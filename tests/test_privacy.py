from authz_hunter.engine.http_client import redact


def test_credentials_redacted():
    data = {
        "password": "example",
        "accessToken": "example-token",
        "Authorization": "Bearer example"
    }

    result = redact(data)

    assert all(
        value == "[REDACTED]"
        for value in result.values()
    )


def test_personal_information_redacted():
    data = {
        "email": "demo@example.com",
        "number": "1234567890",
        "pincode": "1234"
    }

    result = redact(data)

    assert all(
        value == "[REDACTED]"
        for value in result.values()
    )


def test_nested_redaction():
    data = {
        "user": {
            "email": "demo@example.com",
            "id": 5
        }
    }

    result = redact(data)

    assert result["user"]["email"] == "[REDACTED]"
    assert result["user"]["id"] == 5


def test_safe_fields_preserved():
    data = {
        "id": 10,
        "status": "DELIVERED",
        "quantity": 2
    }

    assert redact(data) == data


def test_cookie_redaction():
    assert redact({
        "Set-Cookie": "example"
    })["Set-Cookie"] == "[REDACTED]"
