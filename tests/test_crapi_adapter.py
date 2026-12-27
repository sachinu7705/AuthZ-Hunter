import pytest

from authz_hunter.adapters.crapi import CrAPIAdapter
from authz_hunter.engine.http_client import HTTPClient


def test_crapi_target():

    adapter = CrAPIAdapter()

    assert adapter.target == "http://127.0.0.1:8888"


def test_external_target_blocked():

    client = HTTPClient()

    with pytest.raises(ValueError):
        client.validate_url("https://example.com")


def test_unapproved_port_blocked():

    client = HTTPClient()

    with pytest.raises(ValueError):
        client.validate_url("http://127.0.0.1:9999")


def test_crapi_mutation_blocked():

    client = HTTPClient()

    with pytest.raises(ValueError):
        client.send(
            "PATCH",
            "http://127.0.0.1:8888/api/profile"
        )


def test_crapi_local_target_allowed():

    client = HTTPClient()

    url = "http://127.0.0.1:8888"

    assert client.validate_url(url) == url
