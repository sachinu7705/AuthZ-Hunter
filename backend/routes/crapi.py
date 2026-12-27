from requests.exceptions import HTTPError
from authz_hunter.adapters.crapi import CrAPIAdapter
from backend.services.crapi_resources import (
    discover_resources
)
from flask import Blueprint, jsonify, request

from backend.services.crapi_auth import (
    verify_identity_pair
)


crapi_routes = Blueprint(
    "crapi_routes",
    __name__
)


@crapi_routes.post("/api/crapi/verify-identities")
def verify_identities():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):

        return jsonify({
            "success": False,
            "error": "Invalid identity configuration"
        }), 400

    owner_id = data.get("owner_id")
    candidate_id = data.get("candidate_id")

    if (
        type(owner_id) is not int
        or type(candidate_id) is not int
    ):

        return jsonify({
            "success": False,
            "error": "Valid identity IDs are required"
        }), 400

    try:

        result = verify_identity_pair(
            owner_id,
            candidate_id
        )

        return jsonify(result)

    except ValueError as error:

        return jsonify({
            "success": False,
            "error": str(error)
        }), 400

    except Exception:

        return jsonify({
            "success": False,
            "error": "Unable to verify crAPI identities"
        }), 400


@crapi_routes.get(
    "/api/crapi/resources/<int:identity_id>"
)
def get_crapi_resources(identity_id):

    try:

        resources = discover_resources(
            identity_id
        )

        return jsonify({
            "success": True,
            "resources": resources
        })

    except ValueError as error:

        return jsonify({
            "success": False,
            "error": str(error)
        }), 400

    except Exception:

        return jsonify({
            "success": False,
            "error": "Resource discovery failed"
        }), 400

@crapi_routes.post("/api/crapi/preflight")
def crapi_preflight():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "error": "Invalid configuration"
        }), 400

    try:

        adapter = CrAPIAdapter()

        result = adapter.prepare(
            owner_id=data.get("owner_id"),
            candidate_id=data.get("candidate_id")
        )

        return jsonify(result)

    except ValueError as error:

        return jsonify({
            "success": False,
            "error": str(error)
        }), 400

    except HTTPError as error:

        status = (
            error.response.status_code
            if error.response is not None
            else None
        )

        if status in (401, 403):
            return jsonify({
                "success": False,
                "error": "crAPI authentication or permission validation failed"
            }), 400

        return jsonify({
            "success": False,
            "error": "crAPI upstream request failed"
        }), 502

    except Exception:

        return jsonify({
            "success": False,
            "error": "crAPI preflight failed"
        }), 500

@crapi_routes.post("/api/crapi/baseline")
def run_crapi_baseline():

    from backend.services.scan_storage import save_scan
    from backend.services.settings import get_settings
    from backend.routes.scanner import scan_lock

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "error": "Invalid baseline configuration"
        }), 400

    owner_id = data.get("owner_id")
    candidate_id = data.get("candidate_id")

    if (
        type(owner_id) is not int
        or type(candidate_id) is not int
        or owner_id == candidate_id
    ):
        return jsonify({
            "success": False,
            "error": "Select two different identities"
        }), 400

    if not scan_lock.acquire(blocking=False):
        return jsonify({
            "success": False,
            "error": "A scan is already running"
        }), 409

    try:
        settings = get_settings()

        results = CrAPIAdapter().run(
            owner_id=owner_id,
            candidate_id=candidate_id,
            modules=["bola"],
            rate=settings["rate_limit"],
            timeout=settings["request_timeout"],
            threshold=settings["similarity_threshold"]
        )

        if not results:
            raise ValueError("No baseline results collected")

        confirmed_vulnerabilities = 0

        for result in results:

            stage = result.get("verification", {}).get("assessment_stage")

            if stage == "baseline":

                if (
                    result.get("verdict") not in ("review", "error")
                    or result.get("candidate")
                ):
                    raise ValueError("Unexpected baseline result")

                result["test_type"] = "Authorized Baseline"

                # Retain metadata only, not resource response bodies.
                baseline = result.get("baseline") or {}

                result["baseline"] = {
                    "success": baseline.get("success"),
                    "status_code": baseline.get("status_code"),
                    "duration_ms": baseline.get("duration_ms")
                }

                result["path"] = result["endpoint_template"]
                result["status_code"] = baseline.get("status_code")
                result["duration_ms"] = baseline.get("duration_ms", 0)

            elif stage == "bola_attack":

                if result.get("verdict") not in ("vulnerable", "passed"):
                    raise ValueError("Unexpected BOLA attack result")

                if result.get("verdict") == "vulnerable":
                    confirmed_vulnerabilities += 1

                result["test_type"] = "BOLA"

                candidate = result.get("candidate") or {}

                result["path"] = result["endpoint_template"]
                result["status_code"] = candidate.get("status_code")
                result["duration_ms"] = candidate.get("duration_ms", 0)

            else:
                raise ValueError("Unexpected assessment result")

        scan_id = save_scan(
            results,
            target="http://127.0.0.1:8888"
        )

        baseline_results = [
            result for result in results
            if result.get("verification", {}).get("assessment_stage") == "baseline"
        ]

        valid = sum(
            bool(result.get("verification", {}).get("baseline_valid"))
            for result in baseline_results
        )

        return jsonify({
            "success": True,
            "scan_id": scan_id,
            "assessment_mode": "baseline",
            "summary": {
                "total": len(results),
                "valid_baselines": valid,
                "failed_baselines": len(baseline_results) - valid,
                "confirmed_vulnerabilities": confirmed_vulnerabilities
            }
        })

    except ValueError as error:
        return jsonify({
            "success": False,
            "error": str(error)
        }), 400

    except Exception:
        return jsonify({
            "success": False,
            "error": "Baseline assessment failed"
        }), 500

    finally:
        scan_lock.release()