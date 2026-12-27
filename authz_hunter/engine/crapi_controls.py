from uuid import UUID


def validate_order(response, expected_id):

    if not response.get("success"):
        return False

    if response.get("status_code") != 200:
        return False

    data = response.get("response")

    if not isinstance(data, dict):
        return False

    order = data.get("order")

    if order is None:
        order = data.get("orders")

    if not isinstance(order, dict):
        return False

    return (
        type(expected_id) is int
        and type(order.get("id")) is int
        and order["id"] == expected_id
    )


def validate_vehicle(response, expected_uuid):

    if not response.get("success"):
        return False

    if response.get("status_code") != 200:
        return False

    data = response.get("response")

    if not isinstance(data, dict):
        return False

    try:
        return UUID(str(data.get("carId"))) == UUID(
            str(expected_uuid)
        )
    except (ValueError, TypeError, AttributeError):
        return False
