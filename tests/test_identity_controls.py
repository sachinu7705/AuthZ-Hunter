from authz_hunter.engine.evidence_validator import (
    validate_identity_control,
    validate_resource_control
)


def response(status, data):

    return {
        "success": True,
        "status_code": status,
        "response": data
    }


def test_valid_identity():

    assert validate_identity_control(
        response(200, {"id": 8}),
        8
    )


def test_wrong_identity():

    assert not validate_identity_control(
        response(200, {"id": 9}),
        8
    )


def test_expired_token():

    assert not validate_identity_control(
        response(401, {}),
        8
    )


def test_missing_account():

    assert not validate_identity_control(
        response(200, {}),
        None
    )


def test_valid_resource():

    assert validate_resource_control(
        response(200, {"id": 7}),
        {"id": 7}
    )


def test_wrong_resource():

    assert not validate_resource_control(
        response(200, {"id": 8}),
        {"id": 7}
    )


def test_missing_resource():

    assert not validate_resource_control(
        response(404, {}),
        {"id": 7}
    )


def test_empty_expected_fields():

    assert not validate_resource_control(
        response(200, {"id": 7}),
        {}
    )
