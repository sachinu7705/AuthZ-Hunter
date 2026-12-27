def evaluate_authorization(
    baseline_valid,
    identity_valid,
    resource_control_valid,
    ownership_verified,
    candidate_status,
    protected_data_matched
):
    def result(verdict, reason):
        return {
            "verdict": verdict,
            "reason": reason
        }

    if baseline_valid is not True:
        return result(
            "review",
            "Authorized baseline could not be validated"
        )

    if identity_valid is not True:
        return result(
            "review",
            "Authenticated identity control failed"
        )

    if resource_control_valid is not True:
        return result(
            "review",
            "Resource control could not be validated"
        )

    if ownership_verified is not True:
        return result(
            "review",
            "Resource ownership requires confirmation"
        )

    if candidate_status is None:
        return result(
            "error",
            "Request execution failed"
        )

    if candidate_status == 403:
        return result(
            "passed",
            "Unauthorized resource access was rejected"
        )

    if candidate_status == 401:
        return result(
            "review",
            "Authentication rejection requires investigation"
        )

    if candidate_status == 404:
        return result(
            "review",
            "Resource unavailable or access concealed"
        )

    if candidate_status == 200 and protected_data_matched is True:
        return result(
            "vulnerable",
            "Authorization failure supported by validated evidence"
        )

    return result(
        "review",
        "Insufficient evidence for a confirmed verdict"
    )
