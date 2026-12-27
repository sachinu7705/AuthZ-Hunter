from backend.services.identity_manager import load_identity

from backend.services.auth_service import (
    authenticated_get
)

from backend.services.credential_vault import (
    encrypt_credentials
)

from backend.database import get_db


CRAPI_URL = "http://127.0.0.1:8888"

DASHBOARD_URL = (
    CRAPI_URL
    + "/identity/api/v2/user/dashboard"
)


def verify_crapi_identity(identity_id):

    identity = load_identity(
        identity_id,
        CRAPI_URL
    )

    if identity["auth_type"] != "login":

        raise ValueError(
            "Select a registered crAPI login identity"
        )

    credentials = identity["credentials"]

    expected_login_url = (
        CRAPI_URL + "/identity/api/auth/login"
    )

    if credentials.get("login_url") != expected_login_url:

        raise ValueError(
            "Invalid crAPI login endpoint"
        )

    if credentials.get("refresh_url"):

        raise ValueError(
            "Refresh URL is not configured for this lab"
        )

    response, credentials = authenticated_get(
        DASHBOARD_URL,
        identity["auth_type"],
        credentials
    )

    if response.status_code != 200:

        raise ValueError(
            "crAPI authentication failed"
        )

    profile = response.json()

    if not isinstance(profile, dict):

        raise ValueError(
            "Invalid crAPI profile response"
        )

    account_id = profile.get("id")

    if account_id is None:

        raise ValueError(
            "Account ID missing from profile"
        )

    expected_email = credentials.get(
        "login_body", {}
    ).get("email")

    if (
        not expected_email
        or profile.get("email") != expected_email
    ):

        raise ValueError(
            "Authenticated account does not match identity"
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

    return {
        "identity_id": identity["id"],
        "identity_name": identity["name"],
        "account_id": account_id,
        "role": profile.get("role"),
        "authenticated": True
    }


def verify_identity_pair(owner_id, candidate_id):

    if owner_id == candidate_id:

        raise ValueError(
            "Select two different identities"
        )

    owner = verify_crapi_identity(owner_id)

    candidate = verify_crapi_identity(candidate_id)

    if owner["account_id"] == candidate["account_id"]:

        raise ValueError(
            "Both identities belong to the same account"
        )

    return {
        "success": True,
        "owner": owner,
        "candidate": candidate,
        "distinct_accounts": True
    }
