import requests
from urllib.parse import urlsplit

ALLOWED_AUTH_TARGETS = {
    ("127.0.0.1", 8000),
    ("127.0.0.1", 8888)
}


def validate_local_url(url):

    if not isinstance(url, str):
        raise ValueError("Invalid URL")

    parsed = urlsplit(url)

    if parsed.scheme != "http":
        raise ValueError("Only local HTTP labs are supported")

    if parsed.username or parsed.password:
        raise ValueError("Invalid authentication URL")

    if parsed.fragment:
        raise ValueError("URL fragments are not allowed")

    target = (
        parsed.hostname,
        parsed.port
    )

    if target not in ALLOWED_AUTH_TARGETS:

        raise ValueError(
            "Target is outside the authorized lab scope"
        )

    return url

def local_request(method, url, **kwargs):

    validate_local_url(url)

    with requests.Session() as session:

        session.trust_env = False

        return session.request(
            method,
            url,
            timeout=10,
            allow_redirects=False,
            **kwargs
        )


def extract_token(data, token_path):

    value = data

    for key in token_path.split("."):

        if not isinstance(value, dict):
            raise ValueError("Invalid token path")

        value = value.get(key)

    if not isinstance(value, str) or not value:
        raise ValueError("Token not found in response")

    return value


def login(credentials):

    response = local_request(
        "POST",
        credentials["login_url"],
        json=credentials["login_body"]
    )

    response.raise_for_status()

    data = response.json()

    credentials["access_token"] = extract_token(
        data,
        credentials.get("token_path", "access_token")
    )

    refresh_path = credentials.get("refresh_token_path")

    if refresh_path:

        credentials["refresh_token"] = extract_token(
            data,
            refresh_path
        )

    return credentials


def refresh_token(credentials):

    refresh_url = credentials.get("refresh_url")
    refresh_value = credentials.get("refresh_token")

    if not refresh_url or not refresh_value:
        return login(credentials)

    response = local_request(
        "POST",
        refresh_url,
        json={
            "refresh_token": refresh_value
        }
    )

    response.raise_for_status()

    data = response.json()

    credentials["access_token"] = extract_token(
        data,
        credentials.get("token_path", "access_token")
    )

    refresh_path = credentials.get("refresh_token_path")

    if refresh_path:

        try:
            credentials["refresh_token"] = extract_token(
                data,
                refresh_path
            )

        except ValueError:
            pass

    return credentials


def get_auth_headers(credentials):

    token = credentials.get("access_token")

    if not token:
        return {}

    return {
        "Authorization": f"Bearer {token}"
    }


def authenticated_get(url, auth_type, credentials):

    if auth_type == "none":
        return local_request("GET", url), credentials

    if auth_type == "login":

        if not credentials.get("access_token"):
            credentials = login(credentials)

    response = local_request(
        "GET",
        url,
        headers=get_auth_headers(credentials)
    )

    if response.status_code == 401 and auth_type == "login":

        credentials = refresh_token(credentials)

        response = local_request(
            "GET",
            url,
            headers=get_auth_headers(credentials)
        )

    return response, credentials
