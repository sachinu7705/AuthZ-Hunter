from authz_hunter.engine.evidence_validator import (
    is_valid_evidence
)


def test_redacted_value():
    assert not is_valid_evidence("[REDACTED]")


def test_missing_value():
    assert not is_valid_evidence(None)


def test_valid_id():
    assert is_valid_evidence(101)


def test_nested_redacted_value():
    assert not is_valid_evidence({
        "user": {
            "email": "[REDACTED]"
        }
    })


def test_valid_resource():
    assert is_valid_evidence({
        "id": 101,
        "status": "DELIVERED"
    })
