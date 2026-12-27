import pytest

from authz_hunter.engine.http_client import (
    HTTPClient,
    redact
)


def test_local_sample_allowed():

    client = HTTPClient()

    url = "http://127.0.0.1:8000/api/profile"

    assert client.validate_url(url) == url


def test_local_crapi_allowed():

    client = HTTPClient()

    url = "http://127.0.0.1:8888"

    assert client.validate_url(url) == url


def test_external_target_blocked():

    client = HTTPClient()

    with pytest.raises(ValueError):

        client.validate_url(
            "https://example.com/api"
        )


def test_unapproved_port_blocked():

    client = HTTPClient()

    with pytest.raises(ValueError):

        client.validate_url(
            "http://127.0.0.1:9000"
        )


def test_credentials_redacted():

    data = {
        "name": "Customer A",
        "password": "demo-password",
        "access_token": "demo-token"
    }

    result = redact(data)

    assert result["name"] == "Customer A"

    assert result["password"] == "[REDACTED]"

    assert result["access_token"] == "[REDACTED]"
