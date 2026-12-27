import pytest

from authz_hunter.engine.crapi_verdict import (
    evaluate_authorization
)
from authz_hunter.engine.evidence_validator import (
    validate_resource_control
)
from authz_hunter.engine.crapi_result import (
    build_result
)


@pytest.mark.parametrize(
    "status,ownership,matched,expected",
    [
        (200, True, True, "vulnerable"),
        (403, True, False, "passed"),
        (401, True, False, "review"),
        (404, True, False, "review"),
        (200, False, True, "review"),
        (200, True, False, "review"),
        (None, True, False, "error"),
    ]
)
def test_authorization_pipeline(
    status, ownership, matched, expected
):
    baseline = {
        "success": True,
        "status_code": 200,
        "response": {
            "marker": "synthetic-resource"
        }
    }

    valid = validate_resource_control(
        baseline,
        {"marker": "synthetic-resource"}
    )

    outcome = evaluate_authorization(
        baseline_valid=valid,
        identity_valid=True,
        resource_control_valid=valid,
        ownership_verified=ownership,
        candidate_status=status,
        protected_data_matched=matched
    )

    result = build_result(
        endpoint_template=(
            "/workshop/api/shop/orders/{order_id}"
        ),
        path="/workshop/api/shop/orders/{order_id}",
        identity_id=1,
        identity_name="Synthetic identity",
        outcome=outcome,
        baseline={"status_code": 200},
        candidate={"status_code": status},
        verification={
            "assessment_stage": "simulation",
            "ownership_verified": ownership
        }
    )

    assert result["verdict"] == expected
    assert result["verification"][
        "assessment_stage"
    ] == "simulation"
