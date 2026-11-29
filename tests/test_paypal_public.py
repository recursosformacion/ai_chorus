from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


@pytest.mark.unit
def test_public_paypal_endpoint_devuelve_url_configurada_o_vacia() -> None:
    settings = Settings.load()
    client = TestClient(create_app(settings))
    response = client.get("/api/v1/public/paypal")
    assert response.status_code == 200
    payload = response.json()
    assert {"url", "yearly_url"} <= set(payload)
    assert isinstance(payload["url"], str)
    assert isinstance(payload["yearly_url"], str)
