import yaml
from urllib.parse import urlsplit
from openapi_spec_validator import validate


HTTP_METHODS = {
    "get",
    "post",
    "put",
    "patch",
    "delete",
    "head",
    "options",
    "trace",
}


def check_references(data):
    if isinstance(data, dict):
        for key, value in data.items():
            if key == "$ref":
                if not isinstance(value, str):
                    raise ValueError("Invalid reference")

                if not value.startswith("#/"):
                    raise ValueError(
                        "External references are not supported"
                    )

            check_references(value)

    elif isinstance(data, list):
        for item in data:
            check_references(item)


def validate_target(base_url):
    url = urlsplit(base_url)

    if url.scheme not in ("http", "https"):
        raise ValueError("Target must use HTTP or HTTPS")

    if url.hostname not in ("127.0.0.1", "localhost", "::1"):
        raise ValueError("Only local API targets are allowed")

    if url.username or url.password or url.query or url.fragment:
        raise ValueError("Invalid target URL")

    return base_url.rstrip("/")


def parse_openapi(content, base_url):
    specification = yaml.safe_load(content)

    if not isinstance(specification, dict):
        raise ValueError("Invalid OpenAPI document")

    version = str(specification.get("openapi", ""))

    if not version.startswith(("3.0.", "3.1.")):
        raise ValueError("OpenAPI 3.0 or 3.1 is required")

    check_references(specification)
    validate(specification)

    base_url = validate_target(base_url)

    info = specification.get("info", {})
    endpoints = []

    for path, path_data in specification.get("paths", {}).items():

        if not isinstance(path_data, dict):
            continue

        common_parameters = path_data.get("parameters", [])

        for method, operation in path_data.items():

            if method.lower() not in HTTP_METHODS:
                continue

            if not isinstance(operation, dict):
                continue

            parameters = {}

            for parameter in (
                common_parameters
                + operation.get("parameters", [])
            ):
                key = (
                    parameter.get("name"),
                    parameter.get("in"),
                )

                if "$ref" in parameter:
                    key = (parameter["$ref"], "reference")

                parameters[key] = parameter

            endpoint = {
                "method": method.upper(),
                "path": path,
                "parameters": list(parameters.values()),
                "request_body": operation.get("requestBody"),
                "security": operation.get(
                    "security",
                    specification.get("security", [])
                ),
            }

            endpoints.append(endpoint)

    if not endpoints:
        raise ValueError("No API endpoints found")

    return {
        "name": info.get("title", "Unnamed API"),
        "version": info.get("version", "1.0.0"),
        "base_url": base_url,
        "specification": specification,
        "endpoints": endpoints,
    }
