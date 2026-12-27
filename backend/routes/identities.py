from flask import Blueprint, request, jsonify

from sqlite3 import IntegrityError

from backend.database import get_db

from backend.services.credential_vault import (
    encrypt_credentials,
    decrypt_credentials
)

from backend.services.auth_service import (
    authenticated_get,
    validate_local_url
)


identity_routes = Blueprint("identity_routes", __name__)


def validate_identity(data):

    if not isinstance(data, dict):
        raise ValueError("Invalid identity data")

    name = str(data.get("name", "")).strip()
    role = str(data.get("role", "")).strip()
    auth_type = data.get("auth_type", "bearer")
    credentials = data.get("credentials", {})

    if not name or not role:
        raise ValueError("Name and role are required")

    if len(name) > 100 or len(role) > 100:
        raise ValueError("Name or role is too long")

    if auth_type not in ("bearer", "login", "none"):
        raise ValueError("Invalid authentication type")

    if not isinstance(credentials, dict):
        raise ValueError("Invalid credentials")

    if auth_type == "bearer":

        token = credentials.get("access_token")

        if not isinstance(token, str) or not token.strip():
            raise ValueError("Bearer token is required")

        if "\r" in token or "\n" in token:
            raise ValueError("Invalid Bearer token")

    if auth_type == "login":

        if not credentials.get("login_url"):
            raise ValueError("Login URL is required")

        validate_local_url(credentials["login_url"])

        if not isinstance(credentials.get("login_body"), dict):
            raise ValueError("Login body must be a JSON object")

        if credentials.get("refresh_url"):
            validate_local_url(credentials["refresh_url"])

    if auth_type == "none":
        credentials = {}

    return name, role, auth_type, credentials


@identity_routes.get("/api/identities")
def list_identities():

    with get_db() as db:

        rows = db.execute("""
            SELECT id, name, role, auth_type, created_at
            FROM identities
            ORDER BY id DESC
        """).fetchall()

    return jsonify({
        "success": True,
        "identities": [dict(row) for row in rows]
    })


@identity_routes.post("/api/identities")
def create_identity():

    try:

        data = request.get_json()

        name, role, auth_type, credentials = (
            validate_identity(data)
        )

        encrypted = encrypt_credentials(credentials)

        with get_db() as db:

            cursor = db.execute("""
                INSERT INTO identities (
                    name,
                    role,
                    auth_type,
                    credential_ref
                )
                VALUES (?, ?, ?, ?)
            """, (
                name,
                role,
                auth_type,
                encrypted
            ))

            identity_id = cursor.lastrowid

        return jsonify({
            "success": True,
            "id": identity_id,
            "message": "Identity created successfully"
        }), 201

    except ValueError as error:

        return jsonify({
            "success": False,
            "error": str(error)
        }), 400

    except IntegrityError:

        return jsonify({
            "success": False,
            "error": "Identity name already exists"
        }), 409


@identity_routes.put("/api/identities/<int:identity_id>")
def update_identity(identity_id):

    try:

        data = request.get_json()

        with get_db() as db:

            row = db.execute("""
                SELECT *
                FROM identities
                WHERE id = ?
            """, (identity_id,)).fetchone()

            if not row:

                return jsonify({
                    "success": False,
                    "error": "Identity not found"
                }), 404

            if "credentials" not in data:

                data["credentials"] = decrypt_credentials(
                    row["credential_ref"]
                )

            name, role, auth_type, credentials = (
                validate_identity(data)
            )

            db.execute("""
                UPDATE identities
                SET name = ?,
                    role = ?,
                    auth_type = ?,
                    credential_ref = ?
                WHERE id = ?
            """, (
                name,
                role,
                auth_type,
                encrypt_credentials(credentials),
                identity_id
            ))

        return jsonify({
            "success": True,
            "message": "Identity updated"
        })

    except ValueError as error:

        return jsonify({
            "success": False,
            "error": str(error)
        }), 400

    except IntegrityError:

        return jsonify({
            "success": False,
            "error": "Identity name already exists"
        }), 409


@identity_routes.delete("/api/identities/<int:identity_id>")
def delete_identity(identity_id):

    try:

        with get_db() as db:

            cursor = db.execute("""
                DELETE FROM identities
                WHERE id = ?
            """, (identity_id,))

            if cursor.rowcount == 0:

                return jsonify({
                    "success": False,
                    "error": "Identity not found"
                }), 404

        return jsonify({
            "success": True,
            "message": "Identity deleted"
        })

    except IntegrityError:

        return jsonify({
            "success": False,
            "error": "Identity is referenced by assessment records"
        }), 409


@identity_routes.post("/api/identities/<int:identity_id>/test")
def test_identity(identity_id):

    data = request.get_json() or {}

    try:

        url = validate_local_url(data.get("url", ""))

        with get_db() as db:

            row = db.execute("""
                SELECT *
                FROM identities
                WHERE id = ?
            """, (identity_id,)).fetchone()

        if not row:

            return jsonify({
                "success": False,
                "error": "Identity not found"
            }), 404

        credentials = decrypt_credentials(
            row["credential_ref"]
        )

        response, credentials = authenticated_get(
            url,
            row["auth_type"],
            credentials
        )

        with get_db() as db:

            db.execute("""
                UPDATE identities
                SET credential_ref = ?
                WHERE id = ?
            """, (
                encrypt_credentials(credentials),
                identity_id
            ))

        return jsonify({
            "success": True,
            "status_code": response.status_code,
            "accepted": 200 <= response.status_code < 300,
            "message": "Authentication request completed"
        })

    except Exception as error:

        print(
            "[AUTH ERROR]",
            type(error).__name__,
            flush=True
        )

        response = getattr(error, "response", None)

        if response is not None:

            print(
                "[AUTH HTTP STATUS]",
                response.status_code,
                flush=True
            )

        if isinstance(error, ValueError):

            print(
                "[AUTH VALIDATION] Check token path and configuration",
                flush=True
            )

        return jsonify({
            "success": False,
            "error": "Authentication failed",
            "error_type": type(error).__name__
        }), 400