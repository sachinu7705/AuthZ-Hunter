from authz_hunter.engine.evidence_validator import (
    validate_evidence,
    validate_resource_control
)

from authz_hunter.engine.crapi_verdict import (
    evaluate_authorization
)


def response(status, data):
    return {
        "success": True,
        "status_code": status,
        "response": data
    }


def run_simulation():
    expected = {
        "id": 101,
        "label": "synthetic-test-resource"
    }

    baseline = response(200, expected.copy())

    scenarios = [
        ("Simulated authorization failure",
         response(200, expected.copy()), True),

        ("Secure authorization control",
         response(403, {"message": "Forbidden"}), True),

        ("Unverified ownership",
         response(200, expected.copy()), False),

        ("Authentication rejected",
         response(401, {"message": "Unauthorized"}), True),

        ("Different resource",
         response(200, {"id": 102}), True),

        ("Concealed resource",
         response(404, {"message": "Not found"}), True)
    ]

    results = []

    for name, candidate, ownership in scenarios:

        evidence = validate_evidence(
            baseline,
            candidate,
            expected
        )

        outcome = evaluate_authorization(
            baseline_valid=validate_resource_control(
                baseline, expected
            ),
            identity_valid=True,
            resource_control_valid=True,
            ownership_verified=ownership,
            candidate_status=candidate["status_code"],
            protected_data_matched=validate_resource_control(
                candidate, expected
            )
        )

        results.append({
            "scenario": name,
            "assessment_mode": "simulation",
            "live_finding": False,
            "verdict": outcome["verdict"],
            "reason": outcome["reason"],
            "similarity": evidence.get("similarity")
        })

    return results
