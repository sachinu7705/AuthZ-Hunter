import pytest

from authz_hunter.adapters.crapi import CrAPIAdapter


def test_duplicate_identity_rejected():

    adapter = CrAPIAdapter()

    with pytest.raises(ValueError):
        adapter.prepare(5, 5)


def test_invalid_identity_rejected():

    adapter = CrAPIAdapter()

    with pytest.raises(ValueError):
        adapter.prepare("5", 6)


def test_missing_identity_rejected():

    adapter = CrAPIAdapter()

    with pytest.raises(ValueError):
        adapter.prepare(None, 6)


def test_boolean_identity_rejected():

    adapter = CrAPIAdapter()

    with pytest.raises(ValueError):
        adapter.prepare(True, 6)
