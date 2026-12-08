"""Pruebas unitarias: sincronización de corales OSAP al iniciar sesión y cierre de cookies."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from dataclasses import replace

import pytest
from fastapi.testclient import TestClient

import app.main as main_module
from app.config import Settings
from app.main import create_app


class _FakeAuthResponse:
    def __init__(self, status_code: int, payload: object) -> None:
        self.status_code = status_code
        self._payload = payload

    def json(self):
        return self._payload


def _make_memory_db() -> sqlite3.Connection:
    conn = sqlite3.connect(":memory:", check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.executescript(
        """
        CREATE TABLE groups (
            id TEXT PRIMARY KEY,
            entity_id TEXT,
            name TEXT NOT NULL,
            kind TEXT DEFAULT 'coral',
            status TEXT DEFAULT 'active'
        );
        CREATE TABLE group_members (
            id TEXT PRIMARY KEY,
            group_id TEXT NOT NULL,
            user_sub TEXT NOT NULL,
            role TEXT NOT NULL,
            status TEXT NOT NULL,
            display_name TEXT,
            join_method TEXT,
            joined_at TEXT,
            updated_at TEXT
        );
        """
    )
    conn.execute(
        "INSERT INTO groups (id, entity_id, name, kind, status) "
        "VALUES ('be3c21d1-b43f-484e-a31e-d107a5774d22', 'be3c21d1-b43f-484e-a31e-d107a5774d22', 'Coral Lo Rossinyol', 'coral', 'active')"
    )
    conn.commit()
    return conn


def _make_client(monkeypatch, profile_payload: dict) -> tuple[TestClient, sqlite3.Connection]:
    conn = _make_memory_db()

    @contextmanager
    def fake_connect(_cfg):
        yield conn
        conn.commit()

    class _AuthClient:
        def __init__(self, *args, **kwargs) -> None:
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def request(self, method, url, json=None, headers=None):
            if url.endswith("/auth/me"):
                return _FakeAuthResponse(200, dict(profile_payload))
            if url.endswith("/auth/logout"):
                return _FakeAuthResponse(200, {"ok": True})
            raise AssertionError(f"Unexpected Auth request: {method} {url}")

    settings = replace(Settings.load(), auth_base_url="https://auth.test", secure_cookies=False)
    monkeypatch.setattr(main_module, "_connect", fake_connect)
    monkeypatch.setattr(main_module.httpx, "Client", _AuthClient)
    return TestClient(create_app(settings)), conn


@pytest.mark.unit
def test_me_recognizes_choir_strictly_by_entity_id(monkeypatch) -> None:
    entity_uuid = "be3c21d1-b43f-484e-a31e-d107a5774d22"
    user_uuid = "11111111-2222-4333-8444-555555555555"
    profile = {
        "user_id": user_uuid,
        "email": "cantor@example.test",
        "name": "Ana Cantor",
        "roles": ["user"],
        "email_verified": True,
        "status": "active",
        "onboarding": {"required": False},
        "memberships": [
            {
                "id": "m-1",
                "entity_id": entity_uuid,
                "entity_name": "Coral Lo Rossinyol",
                "entity_kind": "coral",
                "status": "approved",
                "is_manager": False,
                "is_representative": False,
            }
        ],
    }
    client, _conn = _make_client(monkeypatch, profile)

    response = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer tok-1"})
    assert response.status_code == 200, response.text
    body = response.json()

    assert len(body["memberships"]) == 1
    assert body["memberships"][0]["group_id"] == entity_uuid
    assert body["memberships"][0]["group_name"] == "Coral Lo Rossinyol"
    assert body["memberships"][0]["role"] == "member"
    assert body["memberships"][0]["status"] == "active"
    assert len(body["osap_memberships"]) == 1
    assert body["osap_memberships"][0]["entity_id"] == entity_uuid


@pytest.mark.unit
def test_me_does_not_match_choir_by_name_when_entity_id_differs(monkeypatch) -> None:
    other_uuid = "e8b12345-6789-4abc-def0-1234567890ab"
    user_uuid = "11111111-2222-4333-8444-555555555555"
    profile = {
        "user_id": user_uuid,
        "email": "cantor@example.test",
        "name": "Ana Cantor",
        "roles": ["user"],
        "email_verified": True,
        "status": "active",
        "onboarding": {"required": False},
        "memberships": [
            {
                "id": "m-1b",
                "entity_id": other_uuid,
                "entity_name": "Coral Lo Rossinyol",
                "entity_kind": "coral",
                "status": "approved",
                "is_manager": False,
                "is_representative": False,
            }
        ],
    }
    client, _conn = _make_client(monkeypatch, profile)

    response = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer tok-1b"})
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["memberships"] == []


@pytest.mark.unit
def test_me_grants_manager_when_osap_entity_manager(monkeypatch) -> None:
    entity_uuid = "be3c21d1-b43f-484e-a31e-d107a5774d22"
    user_uuid = "22222222-2222-4333-8444-555555555555"
    profile = {
        "user_id": user_uuid,
        "email": "directora@example.test",
        "name": "Directora",
        "roles": ["user"],
        "email_verified": True,
        "status": "active",
        "onboarding": {"required": False},
        "memberships": [
            {
                "id": "m-2",
                "entity_id": entity_uuid,
                "entity_name": "Coral Lo Rossinyol",
                "entity_kind": "coral",
                "status": "approved",
                "is_manager": True,
                "is_representative": True,
            }
        ],
    }
    client, _conn = _make_client(monkeypatch, profile)

    response = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer tok-2"})
    assert response.status_code == 200, response.text
    body = response.json()
    assert len(body["memberships"]) == 1
    assert body["memberships"][0]["role"] == "manager"


@pytest.mark.unit
def test_me_does_not_auto_join_pending_osap_membership(monkeypatch) -> None:
    profile = {
        "user_id": "33333333-2222-4333-8444-555555555555",
        "email": "pendiente@example.test",
        "name": "Pendiente",
        "roles": ["user"],
        "email_verified": True,
        "status": "active",
        "onboarding": {"required": False},
        "memberships": [
            {
                "id": "m-3",
                "entity_id": "c8b12345-6789-4abc-def0-1234567890ab",
                "entity_name": "Coral Lo Rossinyol",
                "entity_kind": "coral",
                "status": "pending",
                "is_manager": False,
                "is_representative": False,
            }
        ],
    }
    client, _conn = _make_client(monkeypatch, profile)

    response = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer tok-3"})
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["memberships"] == []
    assert len(body["osap_memberships"]) == 1


@pytest.mark.unit
def test_logout_deletes_all_session_cookies(monkeypatch) -> None:
    profile = {
        "user_id": "44444444-2222-4333-8444-555555555555",
        "email": "user@example.test",
        "roles": ["user"],
        "email_verified": True,
        "status": "active",
        "onboarding": {"required": False},
        "memberships": [],
    }
    client, _conn = _make_client(monkeypatch, profile)

    response = client.post("/api/v1/auth/logout", headers={"Authorization": "Bearer tok-4"})
    assert response.status_code == 204
    cookies = response.headers.get_list("set-cookie")
    assert any("chorus_access=" in c and "Max-Age=0" in c for c in cookies)
    assert any("chorus_refresh=" in c and "Max-Age=0" in c for c in cookies)
    assert any("chorus_oidc=" in c and "Max-Age=0" in c for c in cookies)
