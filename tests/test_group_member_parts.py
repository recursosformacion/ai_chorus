"""Pruebas unitarias: perfiles musicales múltiples por miembro y grupo (CH-020)."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from dataclasses import replace

import pytest
from fastapi.testclient import TestClient

import app.main as main_module
from app.config import Settings
from app.main import _resource_section_allowed, create_app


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
            kind TEXT DEFAULT 'banda',
            created_by TEXT,
            status TEXT DEFAULT 'active'
        );
        CREATE TABLE group_sections (
            id TEXT PRIMARY KEY,
            group_id TEXT NOT NULL,
            code TEXT,
            name TEXT NOT NULL,
            scope TEXT DEFAULT 'section',
            active INTEGER DEFAULT 1
        );
        CREATE TABLE group_roles (
            id TEXT PRIMARY KEY,
            group_id TEXT NOT NULL,
            scope TEXT NOT NULL,
            code TEXT,
            name TEXT NOT NULL,
            active INTEGER DEFAULT 1
        );
        CREATE TABLE group_members (
            id TEXT PRIMARY KEY,
            group_id TEXT NOT NULL,
            user_sub TEXT NOT NULL,
            role TEXT NOT NULL,
            status TEXT NOT NULL,
            voice_code TEXT,
            voice_label TEXT,
            section_id TEXT,
            musical_role_id TEXT,
            is_section_leader INTEGER DEFAULT 0,
            display_name TEXT,
            updated_at TEXT
        );
        CREATE TABLE group_member_parts (
            id TEXT PRIMARY KEY,
            group_member_id TEXT NOT NULL,
            section_id TEXT,
            voice_code TEXT,
            voice_label TEXT,
            musical_role_id TEXT,
            is_section_leader INTEGER DEFAULT 0,
            is_primary INTEGER DEFAULT 0,
            active INTEGER DEFAULT 1,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        """
    )
    conn.execute("INSERT INTO groups (id, name) VALUES ('band-1', 'Banda Municipal')")
    conn.execute("INSERT INTO group_sections (id, group_id, code, name) VALUES ('sec-bass', 'band-1', 'bass', 'Bajos')")
    conn.execute("INSERT INTO group_sections (id, group_id, code, name) VALUES ('sec-trumpet', 'band-1', 'trumpet', 'Trompetas')")
    conn.execute("INSERT INTO group_sections (id, group_id, code, name) VALUES ('sec-flute', 'band-1', 'flute', 'Flautas')")
    conn.execute(
        "INSERT INTO group_members (id, group_id, user_sub, role, status) "
        "VALUES ('gm-member', 'band-1', '11111111-2222-4333-8444-555555555555', 'member', 'active')"
    )
    conn.execute(
        "INSERT INTO group_members (id, group_id, user_sub, role, status) "
        "VALUES ('gm-manager', 'band-1', '99999999-2222-4333-8444-555555555555', 'manager', 'active')"
    )
    conn.commit()
    return conn


def _make_client(monkeypatch) -> tuple[TestClient, sqlite3.Connection]:
    conn = _make_memory_db()

    @contextmanager
    def fake_connect(_cfg):
        yield conn
        conn.commit()

    profiles = {
        "Bearer member-tok": {
            "user_id": "11111111-2222-4333-8444-555555555555",
            "roles": ["user"],
            "email_verified": True,
            "status": "active",
            "onboarding": {"required": False},
        },
        "Bearer manager-tok": {
            "user_id": "99999999-2222-4333-8444-555555555555",
            "roles": ["user"],
            "email_verified": True,
            "status": "active",
            "onboarding": {"required": False},
        },
    }

    class _AuthClient:
        def __init__(self, *args, **kwargs) -> None:
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def request(self, method, url, json=None, headers=None):
            if url.endswith("/auth/me"):
                auth = (headers or {}).get("Authorization", "")
                if auth in profiles:
                    return _FakeAuthResponse(200, dict(profiles[auth]))
                return _FakeAuthResponse(401, {"detail": "invalid"})
            raise AssertionError(f"Unexpected Auth request: {method} {url}")

    settings = replace(Settings.load(), auth_base_url="https://auth.test", secure_cookies=False)
    monkeypatch.setattr(main_module, "_connect", fake_connect)
    monkeypatch.setattr(main_module.httpx, "Client", _AuthClient)
    return TestClient(create_app(settings)), conn


@pytest.mark.unit
def test_member_can_hold_bass_and_trumpet_and_receive_both_sections(monkeypatch) -> None:
    client, conn = _make_client(monkeypatch)
    member_headers = {"Authorization": "Bearer member-tok"}
    mgr_headers = {"Authorization": "Bearer manager-tok"}
    user_id = "11111111-2222-4333-8444-555555555555"

    # 0. Un miembro ordinario NO puede añadirse puestos por su cuenta (sólo el gestor)
    denied = client.post(
        "/api/v1/groups/band-1/members/@me/parts",
        headers=member_headers,
        json={"section_id": "sec-bass", "voice_code": "bass", "voice_label": "Bajo"},
    )
    assert denied.status_code == 403

    # 1. El gestor asigna el primer puesto (Bajo) al miembro
    r1 = client.post(
        f"/api/v1/groups/band-1/members/{user_id}/parts",
        headers=mgr_headers,
        json={
            "section_id": "sec-bass",
            "voice_code": "bass",
            "voice_label": "Bajo",
        },
    )
    assert r1.status_code == 201, r1.text
    p1 = r1.json()
    assert p1["is_primary"] is True
    assert p1["section_name"] == "Bajos"

    # 2. El gestor asigna un segundo puesto en la misma banda (Trompeta)
    r2 = client.post(
        f"/api/v1/groups/band-1/members/{user_id}/parts",
        headers=mgr_headers,
        json={
            "section_id": "sec-trumpet",
            "voice_code": "trumpet",
            "voice_label": "Trompeta",
        },
    )
    assert r2.status_code == 201, r2.text
    p2 = r2.json()
    assert p2["is_primary"] is False

    # 2b. El miembro puede consultar sus propios puestos en solo lectura
    mine = client.get("/api/v1/groups/band-1/members/@me/parts", headers=member_headers)
    assert mine.status_code == 200
    assert len(mine.json()) == 2

    # 3. Reparto automático: autorizado para Bajos Y para Trompetas, pero NO para Flautas
    assert _resource_section_allowed(conn, "band-1", "sec-bass", user_id) is True
    assert _resource_section_allowed(conn, "band-1", "sec-trumpet", user_id) is True
    assert _resource_section_allowed(conn, "band-1", "sec-flute", user_id) is False

    # 4. Proyección heredada en group_members refleja el perfil primario (Bajo)
    gm = conn.execute("SELECT section_id, voice_code, voice_label FROM group_members WHERE id='gm-member'").fetchone()
    assert gm["section_id"] == "sec-bass"
    assert gm["voice_code"] == "bass"

    # 5. Al borrar Bajo (por el gestor), Trompeta pasa a proyectarse en group_members
    d1 = client.delete(
        f"/api/v1/groups/band-1/members/{user_id}/parts/{p1['id']}",
        headers=mgr_headers,
    )
    assert d1.status_code == 204
    gm_after = conn.execute("SELECT section_id, voice_code, voice_label FROM group_members WHERE id='gm-member'").fetchone()
    assert gm_after["section_id"] == "sec-trumpet"
    assert gm_after["voice_code"] == "trumpet"
    assert _resource_section_allowed(conn, "band-1", "sec-bass", user_id) is False
    assert _resource_section_allowed(conn, "band-1", "sec-trumpet", user_id) is True


@pytest.mark.unit
def test_manager_can_assign_section_leader_on_a_part(monkeypatch) -> None:
    client, conn = _make_client(monkeypatch)
    mgr_headers = {"Authorization": "Bearer manager-tok"}
    member_sub = "11111111-2222-4333-8444-555555555555"

    r = client.post(
        f"/api/v1/groups/band-1/members/{member_sub}/parts",
        headers=mgr_headers,
        json={
            "section_id": "sec-trumpet",
            "voice_code": "trumpet",
            "voice_label": "Trompeta 1",
            "is_section_leader": True,
        },
    )
    assert r.status_code == 201, r.text
    assert r.json()["is_section_leader"] is True

    gm = conn.execute("SELECT is_section_leader FROM group_members WHERE id='gm-member'").fetchone()
    assert gm["is_section_leader"] == 1
