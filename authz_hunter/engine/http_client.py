import time
import json
import requests

from threading import Lock
from urllib.parse import urlsplit


ALLOWED_TARGETS = {
    ("127.0.0.1", 8000),
    ("127.0.0.1", 8888),
}

SENSITIVE_FIELDS = {
    "card_number",
    "card_owner_name",
    "card_type",
    "card_expiry",
    "card_cvv",
    "cvv",
    "transaction_id",
    "fullname",
    "full_name",

    "card_number",
    "card_owner_name",
    "card_type",
    "card_expiry",
    "card_cvv",
    "cvv",
    "transaction_id",
    "fullname",
    "full_name",

    "password",
    "authorization",
    "access_token",
    "refresh_token",
    "token",
    "cookie",
    "secret",
    "api_key",
    "apikey",
    "accesstoken",
    "refreshtoken",
    "set_cookie",
    "email",
    "phone",
    "phone_number",
    "number",
    "pincode",
    "pin",
    "vin",
    "latitude",
    "longitude",
}


def redact(data):

    if isinstance(data, dict):

        return {
            key: (
                "[REDACTED]"
                if key.lower().replace("-", "_") in SENSITIVE_FIELDS
                else redact(value)
            )
            for key, value in data.items()
        }

    if isinstance(data, list):

        return [redact(item) for item in data]

    return data


class HTTPClient:

    def __init__(self, timeout=10, rate_limit=5):

        self.timeout = timeout
        self.interval = 1 / max(1, min(rate_limit, 5))
        self.last_request = 0
        self.lock = Lock()


    def validate_url(self, url):

        parsed = urlsplit(url)

        if parsed.scheme != "http":
            raise ValueError("Only local HTTP lab URLs are supported")

        if parsed.username or parsed.password:
            raise ValueError("Credentials in URLs are not allowed")

        if parsed.fragment:
            raise ValueError("URL fragments are not allowed")

        target = (parsed.hostname, parsed.port)

        if target not in ALLOWED_TARGETS:
            raise ValueError("Target is outside the authorized lab scope")

        return url


    def wait_for_rate_limit(self):

        with self.lock:

            elapsed = time.monotonic() - self.last_request

            if elapsed < self.interval:

                time.sleep(self.interval - elapsed)

            self.last_request = time.monotonic()


    def send(
        self, method, url, headers=None, body=None,
        internal_validator=None
    ):

        self.validate_url(url)

        method = method.upper()

        if method not in {"GET", "HEAD", "OPTIONS", "PATCH"}:
            raise ValueError("HTTP method is not enabled")

        # Mutating requests are restricted to the sample lab.
        if method == "PATCH":

            parsed = urlsplit(url)

            if (
                parsed.port != 8000
                or parsed.path not in {
                    "/api/vulnerable/profile",
                    "/api/secure/profile",
                }
            ):
                raise ValueError("Mutation is outside the sample lab scope")

        self.wait_for_rate_limit()

        started = time.monotonic()

        try:

            with requests.Session() as session:

                session.trust_env = False

                with session.request(
                    method=method,
                    url=url,
                    headers=headers or {},
                    json=body,
                    timeout=self.timeout,
                    allow_redirects=False,
                    stream=True
                ) as response:

                    raw = bytearray()

                    for chunk in response.iter_content(4096):

                        raw.extend(chunk)

                        if len(raw) > 262144:
                            raise ValueError("Response exceeds size limit")

                    try:

                        data = json.loads(raw)

                    except (ValueError, UnicodeError):

                        data = None

                    return {
                        "success": True,
                        "method": method,
                        "url": url,
                        "status_code": response.status_code,
                        "duration_ms": round(
                            (time.monotonic() - started) * 1000, 2
                        ),
                        "content_type": response.headers.get(
                            "Content-Type", ""
                        ),
                        "response": redact(data),
                        "validation": (
                            redact(internal_validator(data))
                            if internal_validator is not None
                            else None
                        ),
                        "request": {
                            "method": method,
                            "body": redact(body),
                        }
                    }

        except (requests.RequestException, ValueError):

            return {
                "success": False,
                "method": method,
                "status_code": None,
                "error": "Request failed or response exceeded limits"
            }
