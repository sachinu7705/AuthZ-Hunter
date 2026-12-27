import requests

TARGETS = {
    "sample": {
        "id": "sample",
        "name": "AuthZ Hunter Sample API",
        "base_url": "http://127.0.0.1:8000",
        "health_path": "/api/health",
        "adapter_ready": True,
        "supported_modes": ["authorization"],
        "supported_modules": [
            "bola",
            "bfla",
            "mass_assignment",
            "unauthenticated"
        ]
    },

    "crapi": {
        "id": "crapi",
        "name": "OWASP crAPI",
        "base_url": "http://127.0.0.1:8888",
        "health_path": "/",
        "adapter_ready": False,
        "supported_modes": ["baseline"],
        "supported_modules": []
    }
}

def get_target(target_id):

    if target_id not in TARGETS:
        raise ValueError("Unsupported lab target")

    return TARGETS[target_id].copy()


def check_target(target_id):

    target = get_target(target_id)

    url = (
        target["base_url"]
        + target["health_path"]
    )

    try:

        with requests.Session() as session:

            session.trust_env = False

            with session.get(
                url,
                timeout=5,
                allow_redirects=False,
                stream=True
            ) as response:

                target["online"] = (
                    200 <= response.status_code < 400
                )

                target["status_code"] = (
                    response.status_code
                )

                target["status"] = (
                    "online"
                    if target["online"]
                    else "unavailable"
                )

    except requests.RequestException:

        target["online"] = False
        target["status_code"] = None
        target["status"] = "offline"

    return target


def list_targets():

    return [
        check_target(target_id)
        for target_id in TARGETS
    ]