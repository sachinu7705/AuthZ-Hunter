import pytest

from authz_hunter.engine.crapi_verdict import (
    evaluate_authorization
)


@pytest.mark.parametrize(
    "status,matched,ownership,expected",
    [
        (403, False, True, "passed"),
        (401, False, True, "review"),
        (404, False, True, "review"),
        (200, True, True, "vulnerable"),
        (200, False, True, "review"),
        (200, True, False, "review"),
        (None, False, True, "error"),
    ]
)
def test_authorization_decision(
    status, matched, ownership, expected
):
    result = evaluate_authorization(
        baseline_valid=True,
        identity_valid=True,
        resource_control_valid=True,
        ownership_verified=ownership,
        candidate_status=status,
        protected_data_matched=matched
    )

    assert result["verdict"] == expected
    assert result["reason"]
