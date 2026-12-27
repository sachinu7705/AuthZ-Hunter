import pytest

from authz_hunter.engine.crapi_verdict import (
    evaluate_authorization
)


@pytest.mark.parametrize("field", [
    "baseline_valid",
    "identity_valid",
    "resource_control_valid",
    "ownership_verified",
    "protected_data_matched",
])
@pytest.mark.parametrize("invalid", [
    None, False, 1, "true", [], {}
])
def test_invalid_control_cannot_confirm_finding(field, invalid):
    controls = {
        "baseline_valid": True,
        "identity_valid": True,
        "resource_control_valid": True,
        "ownership_verified": True,
        "candidate_status": 200,
        "protected_data_matched": True,
    }

    controls[field] = invalid

    result = evaluate_authorization(**controls)

    assert result["verdict"] != "vulnerable"
