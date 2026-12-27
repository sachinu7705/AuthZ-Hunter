import pytest

from authz_hunter.engine.crapi_verdict import (
    evaluate_authorization
)


@pytest.mark.parametrize(
    "changes,expected",
    [
        ({}, "vulnerable"),
        ({"baseline_valid": False}, "review"),
        ({"identity_valid": False}, "review"),
        ({"resource_control_valid": False}, "review"),
        ({"ownership_verified": False}, "review"),
        ({"candidate_status": 403}, "passed"),
        ({"candidate_status": 401}, "review"),
        ({"candidate_status": 404}, "review"),
        ({"candidate_status": None}, "error"),
        ({"protected_data_matched": False}, "review"),
        ({"candidate_status": 500}, "review"),
    ]
)
def test_authorization_verdict(changes, expected):

    evidence = {
        "baseline_valid": True,
        "identity_valid": True,
        "resource_control_valid": True,
        "ownership_verified": True,
        "candidate_status": 200,
        "protected_data_matched": True
    }

    evidence.update(changes)

    result = evaluate_authorization(**evidence)

    assert result["verdict"] == expected
