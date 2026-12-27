import pytest
from flask import Flask
from backend.routes.scanner import scanner_routes


@pytest.fixture
def client():
    app = Flask(__name__)
    app.register_blueprint(scanner_routes)
    app.config["TESTING"] = True
    return app.test_client()


@pytest.mark.parametrize("field", ["target", "target_id"])
def test_crapi_target_selection(client, field):
    response = client.post(
        "/api/engine/run",
        json={field: "crapi"}
    )

    assert response.status_code == 409
    assert response.json["supported_modes"] == ["baseline"]


def test_conflicting_targets(client):
    response = client.post(
        "/api/engine/run",
        json={
            "target": "sample",
            "target_id": "crapi"
        }
    )

    assert response.status_code == 400


def test_invalid_target(client):
    response = client.post(
        "/api/engine/run",
        json={"target_id": "invalid"}
    )

    assert response.status_code == 400
