from authz_hunter.engine.evidence_validator import (
    validate_evidence
)


def response(status, data):

    return {
        "success": True,
        "status_code": status,
        "response": data
    }


def test_access_denied():

    result = validate_evidence(
        response(200, {"id": 7}),
        response(403, {}),
        {"id": 7}
    )

    assert result["verdict"] == "passed"


def test_matching_evidence_requires_review():

    result = validate_evidence(
        response(200, {"id": 7}),
        response(200, {"id": 7}),
        {"id": 7}
    )

    assert result["verdict"] == "review"


def test_invalid_baseline():

    result = validate_evidence(
        response(200, {"id": 8}),
        response(200, {"id": 7}),
        {"id": 7}
    )

    assert result["verdict"] == "review"


def test_missing_resource():

    result = validate_evidence(
        response(200, {"id": 7}),
        response(404, {}),
        {"id": 7}
    )

    assert result["verdict"] == "review"


def test_failed_request():

    result = validate_evidence(
        response(200, {"id": 7}),
        {"success": False},
        {"id": 7}
    )

    assert result["verdict"] == "error"


def test_missing_expected_fields():

    result = validate_evidence(
        response(200, {"id": 7}),
        response(200, {"id": 7}),
        {}
    )

    assert result["verdict"] == "review"
