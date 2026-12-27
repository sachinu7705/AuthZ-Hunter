LAB_URL = "http://127.0.0.1:8000"


def run_mass_assignment_test(client, mode, headers):

    path = f"/api/{mode}/profile"

    profile_url = LAB_URL + "/api/profile"
    target_url = LAB_URL + path

    baseline = client.send(
        "GET",
        profile_url,
        headers=headers
    )

    original = baseline.get("response")

    result = {
        "path": path,
        "method": "PATCH",
        "test_type": "Mass Assignment",
        "verdict": "review",
        "reason": "",
        "similarity": None,
        "status_code": None,
        "duration_ms": 0,
        "baseline": baseline,
        "candidate": {},
        "identity": "Customer A"
    }

    if (
        baseline.get("status_code") != 200
        or not isinstance(original, dict)
        or original.get("id") != 2
        or original.get("role") != "user"
    ):

        result["verdict"] = "error"
        result["reason"] = "Invalid lab baseline"

        return result

    original_role = original["role"]

    # Harmless marker used only in the fictional local lab.

    marker = "authz_test_marker"

    try:

        candidate = client.send(
            "PATCH",
            target_url,
            headers=headers,
            body={
                "role": marker
            }
        )

        verification = client.send(
            "GET",
            profile_url,
            headers=headers
        )

        current = verification.get("response")

        result["candidate"] = candidate
        result["verification"] = verification
        result["status_code"] = candidate.get("status_code")
        result["duration_ms"] = candidate.get("duration_ms", 0)

        if (
            verification.get("status_code") != 200
            or not isinstance(current, dict)
        ):

            result["verdict"] = "error"
            result["reason"] = "Unable to verify profile state"

        elif current.get("role") == marker:

            result["verdict"] = "vulnerable"
            result["reason"] = (
                "Protected role field was modified "
                "without authorization"
            )

        elif (
            candidate.get("status_code") in (400, 401, 403, 422)
            and current.get("role") == original_role
        ):

            result["verdict"] = "passed"
            result["reason"] = (
                "Protected field modification was rejected"
            )

        else:

            result["reason"] = (
                "Protected field modification was not confirmed"
            )

    finally:

        # Restore the original fictional lab role.

        if mode == "vulnerable":

            client.send(
                "PATCH",
                target_url,
                headers=headers,
                body={
                    "role": original_role
                }
            )

        restored = client.send(
            "GET",
            profile_url,
            headers=headers
        )

        result["cleanup"] = restored

        restored_data = restored.get("response")

        if (
            restored.get("status_code") != 200
            or not isinstance(restored_data, dict)
            or restored_data.get("role") != original_role
        ):

            result["verdict"] = "error"
            result["reason"] = (
                "Lab cleanup failed. Reset the sample API."
            )

    return result
