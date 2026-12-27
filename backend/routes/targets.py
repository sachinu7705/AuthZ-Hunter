from flask import Blueprint, jsonify

from backend.services.targets import (
    list_targets,
    check_target
)


target_routes = Blueprint(
    "target_routes",
    __name__
)


@target_routes.get("/api/targets")
def get_targets():

    return jsonify({
        "success": True,
        "targets": list_targets()
    })


@target_routes.get("/api/targets/<target_id>")
def get_target_status(target_id):

    try:

        target = check_target(target_id)

        return jsonify({
            "success": True,
            "target": target
        })

    except ValueError as error:

        return jsonify({
            "success": False,
            "error": str(error)
        }), 404