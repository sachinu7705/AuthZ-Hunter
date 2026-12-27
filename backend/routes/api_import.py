import json
import yaml

from flask import Blueprint, request, jsonify
from backend.database import get_db
from backend.services.openapi_parser import parse_openapi


api_import = Blueprint("api_import", __name__)


@api_import.post("/api/import")
def import_specification():

    uploaded_file = request.files.get("file")
    base_url = request.form.get("base_url", "").strip()

    if not uploaded_file or not uploaded_file.filename:
        return jsonify({
            "success": False,
            "error": "Please select an OpenAPI file"
        }), 400

    if not base_url:
        return jsonify({
            "success": False,
            "error": "Please enter the target URL"
        }), 400

    if not uploaded_file.filename.lower().endswith(
        (".json", ".yaml", ".yml")
    ):
        return jsonify({
            "success": False,
            "error": "Only JSON and YAML files are supported"
        }), 400

    try:
        content = uploaded_file.read(2 * 1024 * 1024 + 1)

        if len(content) > 2 * 1024 * 1024:
            return jsonify({
                "success": False,
                "error": "Maximum file size is 2 MB"
            }), 400

        parsed = parse_openapi(
            content.decode("utf-8"),
            base_url
        )

        with get_db() as db:

            cursor = db.execute("""
                INSERT INTO api_specs (
                    name,
                    version,
                    base_url,
                    specification
                )
                VALUES (?, ?, ?, ?)
            """, (
                parsed["name"],
                parsed["version"],
                parsed["base_url"],
                json.dumps(parsed["specification"])
            ))

            spec_id = cursor.lastrowid

            for endpoint in parsed["endpoints"]:

                db.execute("""
                    INSERT INTO endpoints (
                        spec_id,
                        method,
                        path,
                        parameters,
                        request_body,
                        security
                    )
                    VALUES (?, ?, ?, ?, ?, ?)
                """, (
                    spec_id,
                    endpoint["method"],
                    endpoint["path"],
                    json.dumps(endpoint["parameters"]),
                    json.dumps(endpoint["request_body"]),
                    json.dumps(endpoint["security"])
                ))

        return jsonify({
            "success": True,
            "message": "API imported successfully",
            "spec_id": spec_id,
            "name": parsed["name"],
            "version": parsed["version"],
            "endpoint_count": len(parsed["endpoints"])
        }), 201

    except (ValueError, yaml.YAMLError, UnicodeError) as error:

        return jsonify({
            "success": False,
            "error": str(error)
        }), 400

    except Exception as error:

        from openapi_spec_validator.validation.exceptions import (
            OpenAPIValidationError
        )

        if isinstance(error, OpenAPIValidationError):
            return jsonify({
                "success": False,
                "error": str(error)[:1000]
            }), 400

        raise


@api_import.get("/api/specifications")
def get_specifications():

    with get_db() as db:

        rows = db.execute("""
            SELECT
                api_specs.id,
                api_specs.name,
                api_specs.version,
                api_specs.base_url,
                api_specs.created_at,
                COUNT(endpoints.id) AS endpoint_count
            FROM api_specs
            LEFT JOIN endpoints
                ON endpoints.spec_id = api_specs.id
            GROUP BY api_specs.id
            ORDER BY api_specs.id DESC
        """).fetchall()

    return jsonify({
        "success": True,
        "specifications": [dict(row) for row in rows]
    })


@api_import.delete("/api/specifications/<int:spec_id>")
def delete_specification(spec_id):
    import sqlite3

    # Deletion is available only from the local web frontend.
    if (
        request.remote_addr not in ("127.0.0.1", "::1")
        or request.headers.get("Origin") not in (
            "http://localhost:5173",
            "http://127.0.0.1:5173"
        )
    ):
        return jsonify({
            "success": False,
            "error": "Deletion is restricted to the local web application."
        }), 403

    try:
        with get_db() as db:
            db.execute("BEGIN IMMEDIATE")

            spec = db.execute(
                "SELECT id, name FROM api_specs WHERE id = ?",
                (spec_id,)
            ).fetchone()

            if not spec:
                return jsonify({
                    "success": False,
                    "error": "API specification not found."
                }), 404

            existing_results = db.execute("""
                SELECT COUNT(*) AS total
                FROM test_results
                JOIN endpoints
                    ON endpoints.id = test_results.endpoint_id
                WHERE endpoints.spec_id = ?
            """, (spec_id,)).fetchone()["total"]

            if existing_results:
                return jsonify({
                    "success": False,
                    "error": "This API has historical assessment records. "
                             "Deletion is blocked to preserve evidence."
                }), 409

            endpoint_count = db.execute(
                "SELECT COUNT(*) FROM endpoints WHERE spec_id = ?",
                (spec_id,)
            ).fetchone()[0]

            db.execute(
                "DELETE FROM api_specs WHERE id = ?",
                (spec_id,)
            )

        return jsonify({
            "success": True,
            "message": "API specification deleted successfully.",
            "removed_endpoints": endpoint_count
        })

    except sqlite3.IntegrityError:
        return jsonify({
            "success": False,
            "error": "This API is referenced by existing records."
        }), 409
