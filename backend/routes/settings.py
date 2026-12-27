from flask import Blueprint, jsonify, request

from backend.services.settings import (
    get_settings,
    save_settings,
    reset_settings
)


settings_routes = Blueprint(
    "settings_routes",
    __name__
)


@settings_routes.get("/api/settings")
def read_settings():

    return jsonify({
        "success": True,
        "settings": get_settings()
    })


@settings_routes.put("/api/settings")
def update_settings():

    try:

        settings = save_settings(
            request.get_json(silent=True)
        )

        return jsonify({
            "success": True,
            "message": "Settings saved successfully",
            "settings": settings
        })

    except ValueError as error:

        return jsonify({
            "success": False,
            "error": str(error)
        }), 400


@settings_routes.post("/api/settings/reset")
def restore_settings():

    return jsonify({
        "success": True,
        "message": "Default settings restored",
        "settings": reset_settings()
    })
