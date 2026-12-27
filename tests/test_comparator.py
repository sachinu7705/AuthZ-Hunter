from authz_hunter.engine.comparator import (
    compare_responses,
    calculate_similarity
)


def make_response(status, data):

    return {
        "success": True,
        "status_code": status,
        "response": data
    }


def test_protected_endpoint():

    baseline = make_response(
        200,
        {"id": 101, "owner_id": 2}
    )

    candidate = make_response(
        403,
        {"error": "Access denied"}
    )

    result = compare_responses(
        baseline,
        candidate
    )

    assert result["verdict"] == "passed"


def test_protected_data_exposed():

    baseline = make_response(
        200,
        {"id": 101, "owner_id": 2}
    )

    candidate = make_response(
        200,
        {"id": 101, "owner_id": 2}
    )

    result = compare_responses(
        baseline,
        candidate,
        expected_fields={
            "id": 101,
            "owner_id": 2
        }
    )

    assert result["verdict"] == "vulnerable"


def test_similarity_without_ownership():

    baseline = make_response(
        200,
        {"message": "Success"}
    )

    candidate = make_response(
        200,
        {"message": "Success"}
    )

    result = compare_responses(
        baseline,
        candidate
    )

    assert result["verdict"] == "review"


def test_dynamic_fields():

    first = {
        "id": 101,
        "timestamp": "10:00"
    }

    second = {
        "id": 101,
        "timestamp": "11:00"
    }

    assert calculate_similarity(first, second) == 100


def test_failed_baseline():

    baseline = make_response(
        401,
        {"error": "Unauthorized"}
    )

    candidate = make_response(
        200,
        {"message": "Success"}
    )

    result = compare_responses(
        baseline,
        candidate
    )

    assert result["verdict"] == "review"
