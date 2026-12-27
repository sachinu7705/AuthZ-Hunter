from flask import Blueprint, jsonify, request
from threading import Lock

from backend.services.scan_storage import save_scan
from backend.services.settings import get_settings
from authz_hunter.adapters.sample import SampleAPIAdapter
from authz_hunter.adapters.crapi import CrAPIAdapter
from backend.services.targets import get_target


scanner_routes = Blueprint(
    "scanner_routes",
    __name__
)

scan_lock = Lock()

SUPPORTED_MODULES = {
    "bola",
    "bfla",
    "mass_assignment",
    "unauthenticated"
}


@scanner_routes.post("/api/engine/run")
def run_scan():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):

        return jsonify({
            "success": False,
            "error": "Invalid scan configuration"
        }), 400

    if (
        "target" in data
        and "target_id" in data
        and data["target"] != data["target_id"]
    ):
        return jsonify({
            "success": False,
            "error": "Conflicting target configuration"
        }), 400

    target_id = data.get(
        "target_id",
        data.get("target", "sample")
    )

    if not isinstance(target_id, str):

        return jsonify({
            "success": False,
            "error": "Invalid target"
        }), 400

    try:

        target = get_target(target_id)

    except ValueError as error:

        return jsonify({
            "success": False,
            "error": str(error)
        }), 400

    if target_id == "crapi":
        if data.get("assessment_mode") == "baseline":
            from backend.routes.crapi import run_crapi_baseline
            return run_crapi_baseline()

        return jsonify({
            "success": False,
            "error": "Full crAPI authorization assessment is unavailable",
            "supported_modes": ["baseline"]
        }), 409

    if not target["adapter_ready"]:

        return jsonify({
            "success": False,
            "error": "Target adapter is not ready"
        }), 409


    modules = data.get("modules", [])

    if (
        not isinstance(modules, list)
        or not modules
        or any(
            not isinstance(module, str)
            or module not in target["supported_modules"]
            for module in modules
        )
    ):

        return jsonify({
            "success": False,
            "error": "Select supported test modules"
        }), 400

    # Remove duplicate modules
    modules = list(dict.fromkeys(modules))

    # Load saved scanner settings
    try:

        settings = get_settings()

        rate = settings["rate_limit"]

        timeout = settings["request_timeout"]

        threshold = settings["similarity_threshold"]

        if type(rate) is not int or not 1 <= rate <= 5:
            raise ValueError("Invalid rate limit")

        if type(timeout) is not int or not 1 <= timeout <= 10:
            raise ValueError("Invalid request timeout")

        if type(threshold) is not int or not 50 <= threshold <= 100:
            raise ValueError("Invalid similarity threshold")

    except (ValueError, TypeError, KeyError):

        return jsonify({
            "success": False,
            "error": "Invalid scanner settings"
        }), 400

    # Prevent simultaneous scans
    if not scan_lock.acquire(blocking=False):

        return jsonify({
            "success": False,
            "error": "A scan is already running"
        }), 409

    try:

        # Execute scan using saved settings
        if target_id == "sample":

            results = SampleAPIAdapter().run(
                modules=modules,
                rate=rate,
                timeout=timeout,
                threshold=threshold
            )

        elif target_id == "crapi":

            return jsonify({
                "success": False,
                "error": "crAPI assessment execution is not enabled yet"
            }), 409

        else:

            raise ValueError("Unsupported assessment target")

        # Permanently store scan in SQLite
        scan_id = save_scan(
            results,
            target=target["base_url"]
        )

        # Generate scan summary
        summary = {
            "total": len(results),
            "passed": 0,
            "vulnerable": 0,
            "review": 0,
            "error": 0,
            "skipped": 0
        }

        for result in results:

            verdict = result["verdict"]

            if verdict in (
                "passed",
                "vulnerable",
                "review",
                "error",
                "skipped"
            ):
                summary[verdict] += 1

        return jsonify({
            "success": True,

            "scan_id": scan_id,

            "target": target["base_url"],
            "target_id": target_id,

            "configuration": {
                "rate_limit": rate,
                "request_timeout": timeout,
                "similarity_threshold": threshold,
                "modules": modules
            },

            "summary": summary,

            "results": results
        })

    except ValueError as error:

        return jsonify({
            "success": False,
            "error": str(error)
        }), 400

    finally:

        scan_lock.release()