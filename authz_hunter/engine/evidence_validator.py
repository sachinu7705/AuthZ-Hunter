import math

from authz_hunter.engine.comparator import (
    calculate_similarity
)


def validate_evidence(
    baseline,
    candidate,
    expected_fields,
    threshold=90
):

    def outcome(verdict, reason, similarity=None):

        return {
            "verdict": verdict,
            "reason": reason,
            "similarity": similarity
        }

    if not baseline.get("success"):

        return outcome(
            "error",
            "Baseline request failed"
        )

    if not candidate.get("success"):

        return outcome(
            "error",
            "Candidate request failed"
        )

    if baseline.get("status_code") != 200:

        return outcome(
            "review",
            "Authorized baseline unavailable"
        )

    first = baseline.get("response")
    second = candidate.get("response")

    if not isinstance(first, dict):

        return outcome(
            "review",
            "Invalid baseline evidence"
        )

    if not expected_fields:

        return outcome(
            "review",
            "Protected fields not configured"
        )

    for key, value in expected_fields.items():

        if (
            not is_valid_evidence(value)
            or key not in first
            or first[key] != value
        ):

            return outcome(
                "review",
                "Baseline evidence could not be verified"
            )

    status = candidate.get("status_code")

    if status == 401:

        return outcome(
            "review",
            "Authentication rejected; identity validation required"
        )

    if status == 403:

        return outcome(
            "passed",
            "Access was rejected; identity control required"
        )

    if status == 404:

        return outcome(
            "review",
            "Resource unavailable or access concealed"
        )

    if status != 200:

        return outcome(
            "review",
            "Unexpected response status"
        )

    if not isinstance(second, dict):

        return outcome(
            "review",
            "Candidate JSON evidence unavailable"
        )

    similarity = calculate_similarity(
        first,
        second
    )

    matched = all(
        key in second
        and second[key] == value
        for key, value in expected_fields.items()
    )

    if matched:

        return outcome(
            "review",
            "Protected data matched; ownership and "
            "identity controls must confirm the finding",
            similarity
        )

    if similarity >= threshold:

        return outcome(
            "review",
            "High response similarity",
            similarity
        )

    return outcome(
        "review",
        "Protected data match not established",
        similarity
    )


def validate_identity_control(response, expected_account_id):

    if not isinstance(response, dict):
        return False

    if response.get("success") is not True:
        return False

    if response.get("status_code") != 200:
        return False

    data = response.get("response")

    if not isinstance(data, dict):
        return False

    actual_id = data.get("id")

    return (
        type(expected_account_id) is int
        and expected_account_id > 0
        and type(actual_id) is int
        and actual_id == expected_account_id
    )


def validate_resource_control(
    response,
    expected_fields
):

    if not response.get("success"):
        return False

    if response.get("status_code") != 200:
        return False

    data = response.get("response")

    if not isinstance(data, dict):
        return False

    if not expected_fields:
        return False

    return all(
        is_valid_evidence(value)
        and key in data
        and data[key] == value
        for key, value in expected_fields.items()
    )


def is_valid_evidence(value):
    if value is None:
        return False

    if isinstance(value, str):
        return bool(value.strip()) and value.strip().upper() != "[REDACTED]"

    if isinstance(value, dict):
        return bool(value) and all(
            isinstance(key, str)
            and is_valid_evidence(item)
            for key, item in value.items()
        )

    if isinstance(value, list):
        return bool(value) and all(
            is_valid_evidence(item)
            for item in value
        )

    if type(value) in (bool, int):
        return True

    if type(value) is float:
        return math.isfinite(value)

    return False
