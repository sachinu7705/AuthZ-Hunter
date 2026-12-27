from backend.database import get_db

from backend.services.credential_vault import (
    decrypt_credentials
)

from backend.services.auth_service import (
    validate_local_url
)

from urllib.parse import urlsplit


def load_identity(identity_id, target):

    validate_local_url(target)

    if type(identity_id) is not int:
        raise ValueError("Invalid identity ID")

    with get_db() as db:

        row = db.execute("""
            SELECT
                id,
                name,
                role,
                auth_type,
                credential_ref
            FROM identities
            WHERE id = ?
        """, (identity_id,)).fetchone()

    if row is None:
        raise ValueError("Identity not found")

    credentials = decrypt_credentials(
        row["credential_ref"]
    )

    if row["auth_type"] == "login":

        target_url = urlsplit(target)

        for field in ("login_url", "refresh_url"):

            url = credentials.get(field)

            if not url:
                continue

            validate_local_url(url)

            parsed = urlsplit(url)

            if (
                parsed.scheme != target_url.scheme
                or parsed.hostname != target_url.hostname
                or parsed.port != target_url.port
            ):

                raise ValueError(
                    "Identity authentication URL "
                    "does not match selected target"
                )

    return {
        "id": row["id"],
        "name": row["name"],
        "role": row["role"],
        "auth_type": row["auth_type"],
        "credentials": credentials
    }
