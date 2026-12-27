from backend.services.identity_manager import load_identity

from backend.services.crapi_auth import (
    verify_crapi_identity
)

from backend.services.auth_service import (
    get_auth_headers
)

from authz_hunter.engine.http_client import HTTPClient


CRAPI_URL = "http://127.0.0.1:8888"

VEHICLES_PATH = (
    "/identity/api/v2/vehicle/vehicles"
)

ORDERS_PATH = (
    "/workshop/api/shop/orders/all"
    "?limit=30&offset=0"
)



def validate_inventory(data, expected_email):
    if not isinstance(expected_email, str) or not expected_email:
        return []

    if isinstance(data, dict):
        items = data.get("orders", [])
        owner_key = "user"
        resource_key = "id"
    elif isinstance(data, list):
        items = data
        owner_key = "owner"
        resource_key = "uuid"
    else:
        return []

    if not isinstance(items, list):
        return []

    verified = []

    for item in items:
        if not isinstance(item, dict):
            continue

        owner = item.get(owner_key)

        if (
            isinstance(owner, dict)
            and owner.get("email") == expected_email
            and item.get(resource_key) is not None
        ):
            verified.append(item[resource_key])

    return verified


def discover_resources(identity_id):

    profile = verify_crapi_identity(identity_id)

    identity = load_identity(
        identity_id,
        CRAPI_URL
    )

    credentials = identity["credentials"]

    expected_email = credentials.get(
        "login_body", {}
    ).get("email")

    headers = get_auth_headers(credentials)

    if not headers:
        raise ValueError("Identity token unavailable")

    client = HTTPClient(
        timeout=10,
        rate_limit=3
    )

    vehicles_response = client.send(
        "GET",
        CRAPI_URL + VEHICLES_PATH,
        headers=headers,
        internal_validator=lambda data: validate_inventory(
            data, expected_email
        )
    )

    orders_response = client.send(
        "GET",
        CRAPI_URL + ORDERS_PATH,
        headers=headers,
        internal_validator=lambda data: validate_inventory(
            data, expected_email
        )
    )

    vehicles = []
    orders = []


    vehicle_data = vehicles_response.get("response")

    if (
        vehicles_response.get("status_code") == 200
        and isinstance(vehicle_data, list)
    ):

        for vehicle in vehicle_data:

            if not isinstance(vehicle, dict):
                continue

            owner = vehicle.get("owner")
            vehicle_uuid = vehicle.get("uuid")

            if not isinstance(vehicle_uuid, str):
                continue

            if not vehicle_uuid.strip():
                continue

            ownership_verified = (
                vehicle_uuid in (
                    vehicles_response.get("validation") or []
                )
            )

            if isinstance(owner, dict):
                if owner.get("email") and not ownership_verified:
                    continue

            model = vehicle.get("model") or {}
            company = model.get("vehiclecompany") or {}

            vehicles.append({
                "id": vehicle.get("id"),
                "uuid": vehicle_uuid,
                "status": vehicle.get("status"),
                "company": company.get("name"),
                "model": model.get("model"),
                "year": vehicle.get("year"),
                "ownership_verified": ownership_verified,
                "discovery_source": "authenticated_inventory",
                "ownership_status": (
                    "verified"
                    if ownership_verified
                    else "inventory_only"
                )
            })

    order_data = orders_response.get("response")

    if (
        orders_response.get("status_code") == 200
        and isinstance(order_data, dict)
    ):

        items = order_data.get("orders", [])

        if isinstance(items, list):

            for order in items:

                if not isinstance(order, dict):
                    continue

                owner = order.get("user")

                if not isinstance(owner, dict):
                    continue

                if order.get("id") not in (
                    orders_response.get("validation") or []
                ):
                    continue

                orders.append({
                    "id": order.get("id"),
                    "quantity": order.get("quantity"),
                    "status": order.get("status"),
                    "ownership_verified": True
                })

    return {
        "identity_id": identity_id,
        "identity_name": profile["identity_name"],
        "account_id": profile["account_id"],
        "vehicle_http_status": vehicles_response.get(
            "status_code"
        ),
        "order_http_status": orders_response.get(
            "status_code"
        ),
        "vehicle_count": len(vehicles),
        "order_count": len(orders),
        "vehicles": vehicles,
        "orders": orders
    }
