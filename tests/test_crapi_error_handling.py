import pytest
from flask import Flask
from requests import Response
from requests.exceptions import HTTPError

from backend.routes.crapi import crapi_routes, CrAPIAdapter


@pytest.fixture
def client():
    app = Flask(__name__)
    app.config["TESTING"] = True
    app.register_blueprint(crapi_routes)
    return app.test_client()


@pytest.mark.parametrize(
    "upstream_status, expected_status",
    [
        (401, 400),
        (403, 400),
        (404, 502),
        (503, 502),
    ]
)
def test_upstream_error(
    client, monkeypatch,
    upstream_status, expected_status
):
    def mock_prepare(*args, **kwargs):
        response = Response()
        response.status_code = upstream_status
        raise HTTPError(response=response)

    monkeypatch.setattr(
        CrAPIAdapter, "prepare", mock_prepare
    )

    result = client.post(
        "/api/crapi/preflight",
        json={"owner_id": 1, "candidate_id": 2}
    )

    assert result.status_code == expected_status
    assert result.get_json()["success"] is False


def test_unexpected_error(client, monkeypatch):
    def mock_prepare(*args, **kwargs):
        raise RuntimeError("Synthetic internal error")

    monkeypatch.setattr(
        CrAPIAdapter, "prepare", mock_prepare
    )

    result = client.post(
        "/api/crapi/preflight",
        json={"owner_id": 1, "candidate_id": 2}
    )

    assert result.status_code == 500
    assert result.get_json()["success"] is False
