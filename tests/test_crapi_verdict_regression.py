import pytest

from authz_hunter.engine.crapi_verdict import (
    evaluate_authorization
)


@pytest.mark.parametrize(
    "overrides,expected",
    [
        ({}, "vulnerable"),
        ({"candidate_status": 403}, "passed"),
        ({"candidate_status": 401}, "review"),
        ({"candidate_status": 404}, "review"),
        ({"candidate_status": 500}, "review"),
        ({"candidate_status": None}, "error"),
        ({"baseline_valid": False}, "review"),
        ({"identity_valid": False}, "review"),
        ({"resource_control_valid": False}, "review"),
        ({"ownership_verified": False}, "review"),
        ({"protected_data_matched": False}, "review"),
        ({
            "candidate_status": 403,
            "identity_valid": False
        }, "review"),
        ({
            "candidate_status": 200,
            "ownership_verified": False,
            "protected_data_matched": True
        }, "review"),
    ]
)
def test_authorization_verdict(overrides, expected):

    controls = {
        "baseline_valid": True,
        "identity_valid": True,
        "resource_control_valid": True,
        "ownership_verified": True,
        "candidate_status": 200,
        "protected_data_matched": True
    }

    controls.update(overrides)

    result = evaluate_authorization(**controls)

    assert result["verdict"] == expected
    assert result["reason"]
