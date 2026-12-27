from authz_hunter.engine.crapi_controls import (
    validate_order,
    validate_vehicle
)

VEHICLE_ID = "11111111-1111-4111-8111-111111111111"


def response(data, status=200, success=True):
    return {
        "success": success,
        "status_code": status,
        "response": data
    }


def test_valid_order():
    assert validate_order(
        response({"orders": {"id": 101}}), 101
    )


def test_wrong_order():
    assert not validate_order(
        response({"orders": {"id": 102}}), 101
    )


def test_missing_order():
    assert not validate_order(response({}), 101)


def test_denied_order():
    assert not validate_order(response({}, 403), 101)


def test_boolean_order_id():
    assert not validate_order(
        response({"orders": {"id": True}}), 1
    )


def test_valid_vehicle():
    assert validate_vehicle(
        response({"carId": VEHICLE_ID}),
        VEHICLE_ID
    )


def test_invalid_vehicle():
    assert not validate_vehicle(
        response({"carId": "invalid"}),
        VEHICLE_ID
    )


def test_missing_vehicle():
    assert not validate_vehicle(
        response({}), VEHICLE_ID
    )


def test_denied_vehicle():
    assert not validate_vehicle(
        response({}, 403), VEHICLE_ID
    )


def test_failed_request():
    assert not validate_vehicle(
        response({}, success=False),
        VEHICLE_ID
    )


def test_runtime_order_schema():
    assert validate_order(
        response({"order": {"id": 101}}),
        101
    )


def test_documented_order_schema():
    assert validate_order(
        response({"orders": {"id": 101}}),
        101
    )


def test_invalid_order_structure():
    assert not validate_order(
        response({"order": []}),
        101
    )
