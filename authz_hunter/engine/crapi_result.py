from authz_hunter.engine.http_client import redact

TARGET = "http://127.0.0.1:8888"

SUPPORTED_ENDPOINTS = {
    "/identity/api/v2/vehicle/{vehicleId}/location",
    "/workshop/api/shop/orders/{order_id}",
}

VALID_VERDICTS = {
    "passed",
    "vulnerable",
    "review",
    "skipped",
    "error",
}


def build_result(
    endpoint_template,
    path,
    identity_id,
    identity_name,
    outcome,
    baseline,
    candidate,
    verification,
):
    if endpoint_template not in SUPPORTED_ENDPOINTS:
        raise ValueError("Unsupported assessment endpoint")

    verdict = outcome.get("verdict")

    if verdict not in VALID_VERDICTS:
        raise ValueError("Invalid assessment verdict")

    return {
        "target": TARGET,
        "endpoint_template": endpoint_template,
        "path": path,
        "method": "GET",
        "test_type": "BOLA",
        "identity_id": identity_id,
        "identity": identity_name,
        "verdict": verdict,
        "reason": outcome.get("reason", ""),
        "similarity": outcome.get("similarity"),
        "status_code": candidate.get("status_code"),
        "duration_ms": candidate.get("duration_ms", 0),
        "baseline": redact(baseline),
        "candidate": redact(candidate),
        "verification": redact(verification),
        "cleanup": None,
    }
