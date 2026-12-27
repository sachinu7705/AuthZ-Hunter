import pytest

from authz_hunter.engine.crapi_result import build_result


def make_result(verdict="review"):
    return build_result(
        endpoint_template=(
            "/workshop/api/shop/orders/{order_id}"
        ),
        path="/workshop/api/shop/orders/1",
        identity_id=6,
        identity_name="Test User",
        outcome={
            "verdict": verdict,
            "reason": "Test evidence"
        },
        baseline={
            "status_code": 200,
            "response": {
                "id": 1,
                "email": "demo@example.com"
            }
        },
        candidate={
            "status_code": 403,
            "duration_ms": 25
        },
        verification={
            "identity_valid": True
        }
    )


def test_result_structure():
    result = make_result()

    assert result["method"] == "GET"
    assert result["test_type"] == "BOLA"
    assert result["identity_id"] == 6
    assert result["status_code"] == 403


def test_result_privacy():
    result = make_result()

    assert (
        result["baseline"]["response"]["email"]
        == "[REDACTED]"
    )


def test_result_verdict():
    assert make_result("passed")["verdict"] == "passed"


def test_invalid_verdict():
    with pytest.raises(ValueError):
        make_result("unknown")


def test_verification_preserved():
    result = make_result()

    assert result["verification"]["identity_valid"]
