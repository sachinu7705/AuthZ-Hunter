import pytest

from authz_hunter.engine.http_client import redact


@pytest.mark.parametrize("field", [
    "card_number",
    "card_owner_name",
    "card_type",
    "card_expiry",
    "card_cvv",
    "cvv",
    "transaction_id",
    "fullName",
    "full_name"
])
def test_payment_privacy(field):
    result = redact({
        "payment": {
            field: "synthetic-test-value"
        }
    })

    assert result["payment"][field] == "[REDACTED]"
