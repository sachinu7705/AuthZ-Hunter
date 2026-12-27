from authz_hunter.engine.comparator import (
    compare_responses
)


def response(status, data):

    return {
        "success": True,
        "status_code": status,
        "response": data
    }


def test_secure_response():

    outcome = compare_responses(
        response(200, {"id": 10}),
        response(403, {}),
        expected_fields={"id": 10}
    )

    assert outcome["verdict"] == "passed"


def test_expected_data_match():

    outcome = compare_responses(
        response(200, {"id": 10}),
        response(200, {"id": 10}),
        expected_fields={"id": 10}
    )

    assert outcome["verdict"] == "vulnerable"


def test_invalid_baseline():

    outcome = compare_responses(
        response(200, {"id": 20}),
        response(200, {"id": 10}),
        expected_fields={"id": 10}
    )

    assert outcome["verdict"] == "review"


def test_similarity_alone():

    outcome = compare_responses(
        response(200, {"message": "OK"}),
        response(200, {"message": "OK"})
    )

    assert outcome["verdict"] == "review"


def test_missing_resource():

    outcome = compare_responses(
        response(200, {"id": 10}),
        response(404, {})
    )

    assert outcome["verdict"] == "review"


def test_missing_field():

    outcome = compare_responses(
        response(200, {}),
        response(200, {}),
        expected_fields={"id": None}
    )

    assert outcome["verdict"] == "review"
