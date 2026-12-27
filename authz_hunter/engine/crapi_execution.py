from uuid import UUID
from authz_hunter.engine.evidence_validator import (
    validate_identity_control
)
from authz_hunter.engine.crapi_controls import (
    validate_order,
    validate_vehicle
)
from authz_hunter.engine.http_client import HTTPClient
from authz_hunter.engine.crapi_result import build_result
from backend.services.identity_manager import load_identity
from backend.services.auth_service import get_auth_headers

TARGET = "http://127.0.0.1:8888"
ORDER_ENDPOINT = "/workshop/api/shop/orders/{order_id}"
VEHICLE_ENDPOINT = "/identity/api/v2/vehicle/{vehicleId}/location"

def run_crapi_baseline(
    preparation,
    rate=3,
    timeout=10,
    threshold=90
):
    client = HTTPClient(timeout=timeout, rate_limit=rate)
    results = []

    # We need to store these to use them for the BOLA attack later
    owner_data = {}
    candidate_headers = {}

    # --- PHASE 1: BASELINE COLLECTION ---
    for account in (preparation["owner"], preparation["candidate"]):
        identity = load_identity(account["identity_id"], TARGET)
        headers = get_auth_headers(identity["credentials"])
        if not headers:
            raise ValueError("Authentication unavailable")

        # Store candidate headers for the attack phase
        if account == preparation["candidate"]:
            candidate_headers = headers

        dashboard = client.send("GET", TARGET + "/identity/api/v2/user/dashboard", headers=headers)
        identity_valid = validate_identity_control(dashboard, account["account_id"])
        if not identity_valid:
            raise ValueError("Identity validation failed")

        resources = []
        # Collect resources
        for order in account["orders"][:1]:
            if order.get("ownership_verified"):
                order_id = int(order["id"])
                resources.append((ORDER_ENDPOINT, ORDER_ENDPOINT.format(order_id=order_id)))

        for vehicle in account["vehicles"][:1]:
            vehicle_id = str(UUID(vehicle["uuid"]))
            resources.append((VEHICLE_ENDPOINT, VEHICLE_ENDPOINT.format(vehicleId=vehicle_id)))

        # Save owner resources specifically for BOLA testing
        if account == preparation["owner"]:
            owner_data["resources"] = resources

        # Baseline verification
        for template, path in resources:
            baseline = client.send("GET", TARGET + path, headers=headers)
            valid = False
            if template == ORDER_ENDPOINT:
                valid = validate_order(baseline, int(path.rsplit("/", 1)[-1]))
            elif template == VEHICLE_ENDPOINT:
                valid = validate_vehicle(baseline, path.split("/")[-2])

            results.append(build_result(
                endpoint_template=template,
                path=path,
                identity_id=account["identity_id"],
                identity_name=account["identity_name"],
                outcome={"verdict": "review" if valid else "error", "reason": "Authorized baseline collected"},
                baseline={"success": baseline.get("success"), "status_code": baseline.get("status_code"), "duration_ms": baseline.get("duration_ms"), "resource_validated": bool(valid)},
                candidate={},
                verification={"identity_valid": identity_valid, "baseline_valid": bool(valid), "assessment_stage": "baseline", "similarity_threshold": threshold}
            ))

    # --- PHASE 2: AUTOMATED BOLA ATTACK ---
    # This is the new function that satisfies your assignment requirement
    for template, path in owner_data.get("resources", []):
        # Try to access OWNER'S resource using CANDIDATE'S headers
        attack_response = client.send("GET", TARGET + path, headers=candidate_headers)

        # BOLA Detection Logic:
        # If the candidate gets a 200 OK for a resource they don't own -> BOLA!
        is_vulnerable = (attack_response.get("status_code") == 200)

        results.append(build_result(
            endpoint_template=template,
            path=path,
            identity_id=preparation["candidate"]["identity_id"],
            identity_name=preparation["candidate"]["identity_name"],
            outcome={
                "verdict": "vulnerable" if is_vulnerable else "passed",
                "reason": "BOLA Detected: Candidate accessed Owner's resource" if is_vulnerable else "Passed: Access Denied"
            },
            baseline={}, # No baseline for attack phase
            candidate={
                "success": attack_response.get("success"),
                "status_code": attack_response.get("status_code"),
                "duration_ms": attack_response.get("duration_ms")
            },
            verification={
                "identity_valid": True,
                "baseline_valid": True,
                "assessment_stage": "bola_attack",
                "similarity_threshold": threshold
            }
        ))

    return results