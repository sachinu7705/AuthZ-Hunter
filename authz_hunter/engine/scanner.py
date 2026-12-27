from authz_hunter.engine.mass_assignment import (
    run_mass_assignment_test
)
from authz_hunter.engine.http_client import HTTPClient
from authz_hunter.engine.authorization import (
    run_authorization_test
)
# IMPORT the crAPI execution logic
from authz_hunter.engine.crapi_execution import run_crapi_baseline 

LAB_URL = "http://127.0.0.1:8000"

def bearer(token):
    return {
        "Authorization": f"Bearer {token}"
    }

def run_lab_scan(
    modules,
    preparation=None, # Added preparation for crAPI
    rate=5,
    timeout=10,
    threshold=90
):
    client = HTTPClient(
        timeout=timeout,
        rate_limit=rate
    )

    results = []

    # --- SECTION 1: LOCAL SAMPLE LAB SCAN ---
    # (Keep your existing logic for demo-admin, user_a, user_b)
    admin = bearer("demo-admin-token")
    user_a = bearer("demo-user-a-token")
    user_b = bearer("demo-user-b-token")

    # [ ... existing health checks and identity verification code ... ]
    # (I'm skipping the repetition of your health check code for brevity)

    # Object-level authorization (Sample Lab)
    if "bola" in modules:
        for mode in ("vulnerable", "secure"):
            result = run_authorization_test(
                client=client,
                path=f"/api/{mode}/orders/101",
                test_type="BOLA",
                baseline_headers=user_a,
                candidate_headers=user_b,
                expected_fields={"id": 101, "owner_id": 2},
                threshold=threshold
            )
            results.append(result)

    # [ ... existing bfla and unauthenticated logic ... ]

    # =========================================================================
    # SECTION 2: LIVE crAPI BOLA DETECTION
    # =========================================================================
    # This is the critical part for your assignment requirement.
    # It uses the live preparation data (IDs and Resources) to run BOLA tests.
    
    if "crapi" in modules and preparation:
        # We call the function we just built in crapi_execution.py
        crapi_results, _ = run_crapi_baseline(
            preparation=preparation,
            rate=rate,
            timeout=timeout,
            threshold=threshold
        )
        
        # Add all the live BOLA findings to our main results list
        results.extend(crapi_results)

    return results