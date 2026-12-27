from authz_hunter.engine.comparator import compare_responses

LAB_URL = "http://127.0.0.1:8000"

def run_authorization_test(
    client,
    path,
    test_type,
    baseline_headers,
    candidate_headers,
    expected_fields=None,
    threshold=90
):
    url = LAB_URL + path

    # 1. Get the Baseline (The "Owner's" view)
    baseline = client.send(
        "GET",
        url,
        headers=baseline_headers
    )

    # 2. Get the Candidate's response (The "Attacker's" view)
    candidate = client.send(
        "GET",
        url,
        headers=candidate_headers
    )

    # 3. Compare the responses for similarity (Your original logic)
    comparison = compare_responses(
        baseline,
        candidate,
        threshold=threshold,
        expected_fields=expected_fields
    )

    # =========================================================================
    # AUTOMATED BOLA DETECTION LOGIC
    # =========================================================================
    # A BOLA vulnerability exists if:
    # a) The Owner gets a 200 OK (Baseline is successful)
    # b) The Candidate ALSO gets a 200 OK (Unauthorized access granted)
    # c) The content is similar (They are seeing the same object)
    
    final_verdict = comparison["verdict"]
    final_reason = comparison["reason"]

    baseline_status = baseline.get("status_code")
    candidate_status = candidate.get("status_code")

    if test_type == "BOLA":
        if baseline_status == 200 and candidate_status == 200:
            # BOLA DETECTED: The candidate accessed a resource they shouldn't have
            final_verdict = "vulnerable"
            final_reason = "BOLA Detected: Unauthorized access to object granted (200 OK)"
        elif baseline_status == 200 and candidate_status in [401, 403]:
            # PASSED: The server blocked the unauthorized request
            final_verdict = "passed"
            final_reason = "Passed: Authorization correctly blocked access"

    return {
        "path": path,
        "method": "GET",
        "test_type": test_type,
        "verdict": final_verdict,
        "reason": final_reason,
        "similarity": comparison["similarity"],
        "status_code": candidate.get("status_code"),
        "duration_ms": candidate.get("duration_ms", 0),
        "baseline": baseline,
        "candidate": candidate
    }