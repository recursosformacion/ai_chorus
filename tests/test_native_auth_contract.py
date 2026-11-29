from __future__ import annotations

from dataclasses import replace

import pytest
from fastapi.testclient import TestClient

import app.main as main_module
from app.config import Settings
from app.main import create_app

ACCESS = "native-access-1"
REFRESH = "native-refresh-token-0001"
ROTATED_ACCESS = "native-access-2"
ROTATED_REFRESH = "native-refresh-token-0002"


class _Response:
    def __init__(self, status_code: int, payload: object) -> None:
        self.status_code = status_code
        self._payload = payload

    def json(self):
        return self._payload


class _AuthClient:
    calls: list[tuple[str, str, dict | None, dict | None]] = []

    def __init__(self, *args, **kwargs) -> None:
        pass

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def request(self, method, url, json=None, headers=None):
        type(self).calls.append((method, url, json, headers))
        if url.endswith("/auth/login"):
            assert json == {"email": "user@example.test", "password": "secret"}
            return _Response(200, {
                "access_token": ACCESS,
                "refresh_token": REFRESH,
                "user_id": "user-1",
                "roles": ["user"],
                "email_verified": True,
            })
        if url.endswith("/auth/me"):
            assert headers == {"Authorization": f"Bearer {ACCESS}"}
            return _Response(200, {
                "user_id": "user-1",
                "email": "user@example.test",
                "onboarding": {"required": False},
            })
        if url.endswith("/auth/refresh"):
            if json == {"refresh_token": REFRESH}:
                return _Response(200, {
                    "access_token": ROTATED_ACCESS,
                    "refresh_token": ROTATED_REFRESH,
                    "user_id": "user-1",
                    "roles": ["user"],
                    "email_verified": True,
                })
            return _Response(401, {"detail": "invalid refresh"})
        if url.endswith("/auth/logout"):
            assert headers == {"Authorization": f"Bearer {ACCESS}"}
            return _Response(200, {"ok": True})
        raise AssertionError(f"Unexpected Auth request: {method} {url}")


@pytest.fixture()
def client(monkeypatch) -> TestClient:
    _AuthClient.calls = []
    settings = replace(Settings.load(), auth_base_url="https://auth.test")
    monkeypatch.setattr(main_module.httpx, "Client", _AuthClient)
    return TestClient(create_app(settings))


def test_native_login_returns_tokens_without_cookies(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/native/login",
        json={"email": "user@example.test", "password": "secret"},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["access_token"] == ACCESS
    assert body["refresh_token"] == REFRESH
    assert body["onboarding"] == {"required": False}
    assert body["onboarding_url"].endswith("/auth/onboarding")
    assert not response.headers.get_list("set-cookie")


def test_native_login_alias(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/login/native",
        json={"email": "user@example.test", "password": "secret"},
    )
    assert response.status_code == 200, response.text


def test_native_refresh_rotates_and_does_not_set_cookies(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/refresh/native",
        json={"refresh_token": REFRESH},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["access_token"] == ROTATED_ACCESS
    assert body["refresh_token"] == ROTATED_REFRESH
    assert not response.headers.get_list("set-cookie")


def test_native_refresh_rejects_reused_or_expired_token(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/native/refresh",
        json={"refresh_token": "already-used-refresh-token-0001"},
    )
    assert response.status_code == 401


def test_native_refresh_requires_token(client: TestClient) -> None:
    response = client.post("/api/v1/auth/refresh/native", json={})
    assert response.status_code == 422


def test_native_logout_uses_bearer_without_cookie(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/logout/native",
        headers={"Authorization": f"Bearer {ACCESS}"},
    )
    assert response.status_code == 200, response.text
    assert response.json() == {"ok": True}

