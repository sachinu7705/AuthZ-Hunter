import json

from difflib import SequenceMatcher


IGNORED_FIELDS = {
    "timestamp",
    "request_id",
    "trace_id",
    "updated_at",
    "duration_ms",
}


def normalize(data):

    if isinstance(data, dict):

        return {
            key: normalize(value)
            for key, value in data.items()
            if key.lower() not in IGNORED_FIELDS
        }

    if isinstance(data, list):

        return [
            normalize(item)
            for item in data
        ]

    return data


def calculate_similarity(first, second):

    first = json.dumps(
        normalize(first),
        sort_keys=True
    )

    second = json.dumps(
        normalize(second),
        sort_keys=True
    )

    return round(
        SequenceMatcher(
            None, first, second
        ).ratio() * 100,
        2
    )


def result(verdict, reason, similarity=None):

    return {
        "verdict": verdict,
        "reason": reason,
        "similarity": similarity
    }


def matches_fields(data, expected_fields):

    if not isinstance(data, dict):
        return False

    if not expected_fields:
        return False

    return all(
        key in data
        and data[key] == value
        for key, value in expected_fields.items()
    )


def compare_responses(
    baseline,
    candidate,
    threshold=90,
    expected_fields=None
):

    if not baseline.get("success"):

        return result(
            "error",
            "Baseline request failed"
        )

    if not candidate.get("success"):

        return result(
            "error",
            "Candidate request failed"
        )

    baseline_status = baseline.get("status_code")
    candidate_status = candidate.get("status_code")

    if baseline_status != 200:

        return result(
            "review",
            "Authorized baseline was not successful"
        )

    first = baseline.get("response")
    second = candidate.get("response")

    if first is None:

        return result(
            "review",
            "Baseline JSON evidence unavailable"
        )

    if expected_fields and not matches_fields(
        first, expected_fields
    ):

        return result(
            "review",
            "Baseline does not contain expected data"
        )

    if candidate_status in (401, 403):

        return result(
            "passed",
            "Unauthorized request was rejected"
        )

    if candidate_status == 404:

        return result(
            "review",
            "Resource unavailable or access concealed"
        )

    if candidate_status != 200:

        return result(
            "review",
            "Unexpected response status"
        )

    if second is None:

        return result(
            "review",
            "Candidate JSON evidence unavailable"
        )

    similarity = calculate_similarity(
        first, second
    )

    if matches_fields(second, expected_fields):

        return result(
            "vulnerable",
            "Response contains expected protected data",
            similarity
        )

    if similarity >= threshold:

        return result(
            "review",
            "Similar responses require verification",
            similarity
        )

    return result(
        "review",
        "Response differs from authorized baseline",
        similarity
    )