from backend.services.crapi_resources import validate_inventory
from authz_hunter.engine.http_client import redact
from authz_hunter.engine.evidence_validator import (
    validate_resource_control
)


def test_order_ownership():
    data = {
        "orders": [
            {
                "id": 1,
                "user": {"email": "owner@example.com"}
            },
            {
                "id": 2,
                "user": {"email": "other@example.com"}
            }
        ]
    }

    assert validate_inventory(
        data, "owner@example.com"
    ) == [1]


def test_email_remains_private():
    data = {"email": "owner@example.com"}

    assert redact(data)["email"] == "[REDACTED]"


def test_missing_email():
    assert validate_inventory(
        {"orders": []}, None
    ) == []


def test_unknown_vehicle_owner():
    data = [{"uuid": "demo-vehicle", "owner": None}]

    assert validate_inventory(
        data, "owner@example.com"
    ) == []


def test_redacted_resource_control():
    response = {
        "success": True,
        "status_code": 200,
        "response": {"email": "[REDACTED]"}
    }

    assert not validate_resource_control(
        response,
        {"email": "[REDACTED]"}
    )
