from backend.services.targets import check_target
from backend.services.crapi_auth import verify_identity_pair
from backend.services.crapi_resources import discover_resources
from authz_hunter.engine.crapi_execution import run_crapi_baseline

import requests

class CrAPIAdapter:

    target = "http://127.0.0.1:8888"

    def check_availability(self):
        target = check_target("crapi")
        if not target["online"]:
            raise ValueError("OWASP crAPI is not running")
        return target

    def run(self, owner_id, candidate_id, modules=None, rate=3, timeout=10, threshold=90):
        """
        Full crAPI baseline + BOLA flow: prepares the owner/candidate
        resources, then runs the live baseline collection and BOLA
        attack phase against them.
        """
        preparation = self.prepare(owner_id, candidate_id)
        results = run_crapi_baseline(
            preparation=preparation,
            rate=rate,
            timeout=timeout,
            threshold=threshold
        )
        return results

    def prepare(self, owner_id, candidate_id):
        if (
            type(owner_id) is not int
            or type(candidate_id) is not int
        ):
            raise ValueError("Invalid identity IDs")

        if owner_id == candidate_id:
            raise ValueError("Select different identities")

        self.check_availability()

        pair = verify_identity_pair(
            owner_id,
            candidate_id
        )

        if not pair.get("distinct_accounts"):
            raise ValueError("Separate accounts are required")

        # --- THESE ARE THE VARIABLES THE ERROR WAS COMPLAINING ABOUT ---
        owner = discover_resources(owner_id)
        candidate = discover_resources(candidate_id)

        for resource in (owner, candidate):
            if resource.get("vehicle_http_status") != 200:
                raise ValueError("Vehicle discovery failed")
            if resource.get("order_http_status") != 200:
                raise ValueError("Order discovery failed")

        owner_orders = {
            order["id"]
            for order in owner["orders"]
            if order.get("ownership_verified")
            and order.get("id") is not None
        }

        candidate_orders = {
            order["id"]
            for order in candidate["orders"]
            if order.get("ownership_verified")
            and order.get("id") is not None
        }

        owner_vehicles = {
            vehicle["uuid"]
            for vehicle in owner["vehicles"]
            if vehicle.get("uuid")
        }

        candidate_vehicles = {
            vehicle["uuid"]
            for vehicle in candidate["vehicles"]
            if vehicle.get("uuid")
        }

        return {
            "success": True,
            "target": self.target,
            "distinct_accounts": True,
            "owner": owner,
            "candidate": candidate,
            "validation": {
                "separate_order_inventories": bool(
                    owner_orders
                    and candidate_orders
                    and owner_orders.isdisjoint(candidate_orders)
                ),
                "separate_vehicle_inventories": bool(
                    owner_vehicles
                    and candidate_vehicles
                    and owner_vehicles.isdisjoint(candidate_vehicles)
                ),
                "explicit_vehicle_ownership": all(
                    resource["vehicles"]
                    and all(
                        vehicle.get("ownership_verified")
                        for vehicle in resource["vehicles"]
                    )
                    for resource in (owner, candidate)
                )
            }
        }

    def test_bola_access(self, candidate_token, owner_resource_id, resource_type="vehicle"):
        """
        BOLA Detection Engine.
        """
        if resource_type == "vehicle":
            url = f"{self.target}/identity/api/v2/vehicle/{owner_resource_id}/location"
        elif resource_type == "order":
            url = f"{self.target}/workshop/api/shop/orders/{owner_resource_id}"
        else:
            raise ValueError("Unsupported resource type for BOLA test")

        headers = {"Authorization": f"Bearer {candidate_token}"}

        try:
            response = requests.get(url, headers=headers, timeout=5)
            if response.status_code == 200:
                return {"vulnerable": True, "status_code": 200, "evidence": "Access Granted"}
            elif response.status_code in [401, 403]:
                return {"vulnerable": False, "status_code": response.status_code, "evidence": "Access Denied"}
            else:
                return {"vulnerable": False, "status_code": response.status_code, "evidence": "Unexpected response"}
        except Exception as e:
            return {"vulnerable": False, "error": str(e)}

    def validate_readiness(self, owner_id, candidate_id):
        preparation = self.prepare(owner_id, candidate_id)
        validation = preparation["validation"]
        return {
            "success": True,
            "target": self.target,
            "distinct_accounts": preparation["distinct_accounts"],
            "checks": {
                "authentication": True,
                "order_inventory": validation["separate_order_inventories"],
                "vehicle_inventory": validation["separate_vehicle_inventories"],
                "explicit_vehicle_ownership": validation["explicit_vehicle_ownership"]
            },
        }