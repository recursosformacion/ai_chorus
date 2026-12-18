"""Agenda de grupo y RSVP binario (Asisto / No asisto)."""

from __future__ import annotations

from dataclasses import replace

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


class FakeAuthResponse:
    def __init__(self, status_code, body):
        self.status_code = status_code
        self._body = body

    def json(self):
        return self._body


def install_fake_auth(monkeypatch, profiles, auth_base_url="https://auth.test"):
    class FakeAuthClient:
        def __init__(self, timeout=None):
            self.timeout = timeout

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def request(self, method, url, json=None, headers=None):
            # Normalizar URL: quitar el auth_base_url configurado
            path = url.removeprefix(auth_base_url.rstrip("/"))
            token = (headers or {}).get("Authorization", "").removeprefix("Bearer ")
            if method == "GET" and path in ("/auth/me", "/auth/me/"):
                profile = profiles.get(token)
                return FakeAuthResponse(200, profile) if profile else FakeAuthResponse(401, {})
            if method == "POST" and path in ("/auth/login", "/auth/login/"):
                return FakeAuthResponse(200, {
                    "access_token": f"token-{profiles.keys()}",
                    "refresh_token": "refresh-token",
                    "user_id": "test-user",
                    "roles": ["user"],
                    "email_verified": True,
                })
            if method == "POST" and path in ("/auth/refresh", "/auth/refresh/"):
                return FakeAuthResponse(200, {
                    "access_token": "new-access-token",
                    "refresh_token": "new-refresh-token",
                })
            return FakeAuthResponse(404, {})

    monkeypatch.setattr("app.main.httpx.Client", FakeAuthClient)


def _profile(user_id: str, *, representative: bool = False, entity_id: str | None = "entity-1"):
    memberships = (
        [
            {
                "entity_id": entity_id,
                "entity_name": "Coral Aurora" if entity_id == "entity-1" else "Otro Coro",
                "entity_kind": "coral",
                "status": "approved",
                "is_representative": representative,
            }
        ]
        if entity_id
        else []
    )
    return {
        "user_id": user_id,
        "roles": ["user"],
        "email_verified": True,
        "status": "active",
        "onboarding": {"required": False},
        "memberships": memberships,
    }


@pytest.mark.integration
def test_create_group_event_and_rsvp(integration_settings, monkeypatch):
    profiles = {
        "token-rep": _profile("rep-1", representative=True, entity_id="entity-1"),
        "token-other": _profile("other-1", entity_id=None),
        "token-third": _profile("third-1", entity_id="entity-other"),
    }
    settings = replace(integration_settings, auth_base_url="https://auth.test")
    install_fake_auth(monkeypatch, profiles, settings.auth_base_url)
    with TestClient(create_app(settings)) as client:
        headers = {"Authorization": "Bearer token-rep"}
        group = client.post(
            "/api/v1/groups",
            headers=headers,
            json={"entity_id": "entity-1", "name": "Coral Aurora"},
        )
        assert group.status_code == 201
        group_id = group.json()["id"]
        join_code = group.json()["join_code"]

        joined = client.post(
            "/api/v1/groups/join",
            headers={"Authorization": "Bearer token-other"},
            json={"code": join_code},
        )
        assert joined.status_code == 200

        event = client.post(
            "/api/v1/events",
            headers=headers,
            json={
                "group_id": group_id,
                "kind": "rehearsal",
                "title": "Ensayo general",
                "starts_at": "2030-01-10T19:30:00+01:00",
                "location": "Sala 2",
            },
        )
        assert event.status_code == 201
        event_id = event.json()["id"]
        assert event.json()["rsvp_required"] is True

        agenda = client.get("/api/v1/agenda", headers=headers).json()
        assert agenda["events"][0]["id"] == event_id
        assert agenda["events"][0]["my_rsvp"] is None

        assert client.post(
            f"/api/v1/events/{event_id}/rsvp",
            headers=headers,
            json={"status": "yes"},
        ).status_code == 200
        agenda = client.get("/api/v1/agenda", headers=headers).json()
        assert agenda["events"][0]["my_rsvp"] == "yes"

        assert client.post(
            f"/api/v1/events/{event_id}/rsvp",
            headers=headers,
            json={"status": "no"},
        ).status_code == 200
        agenda = client.get("/api/v1/agenda", headers=headers).json()
        assert agenda["events"][0]["my_rsvp"] == "no"

        other = client.get(
            "/api/v1/agenda", headers={"Authorization": "Bearer token-other"}
        ).json()
        assert other["events"][0]["id"] == event_id
        assert client.post(
            f"/api/v1/events/{event_id}/rsvp",
            headers={"Authorization": "Bearer token-other"},
            json={"status": "yes"},
        ).status_code == 200

        third = client.get(
            "/api/v1/agenda", headers={"Authorization": "Bearer token-third"}
        ).json()
        assert third["events"] == []
        assert client.post(
            f"/api/v1/events/{event_id}/rsvp",
            headers={"Authorization": "Bearer token-third"},
            json={"status": "yes"},
        ).status_code == 403


@pytest.mark.integration
def test_note_does_not_take_rsvp(integration_settings, monkeypatch):
    profiles = {"token-rep": _profile("rep-1", representative=True)}
    settings = replace(integration_settings, auth_base_url="https://auth.test")
    install_fake_auth(monkeypatch, profiles, settings.auth_base_url)
    with TestClient(create_app(settings)) as client:
        headers = {"Authorization": "Bearer token-rep"}
        group_id = client.post(
            "/api/v1/groups",
            headers=headers,
            json={"entity_id": "entity-note-test", "name": "Coral Nota"},
        ).json()["id"]
        event_id = client.post(
            "/api/v1/events",
            headers=headers,
            json={
                "group_id": group_id,
                "kind": "note",
                "title": "Aviso de sala",
                "starts_at": "2030-01-10T19:30:00+01:00",
            },
        ).json()["id"]

        response = client.post(
            f"/api/v1/events/{event_id}/rsvp", headers=headers, json={"status": "yes"}
        )
        assert response.status_code == 400


@pytest.mark.integration
def test_recurring_series_edit_and_delete(integration_settings, monkeypatch):
    profiles = {"token-rep": _profile("rep-1", representative=True)}
    settings = replace(integration_settings, auth_base_url="https://auth.test")
    install_fake_auth(monkeypatch, profiles, settings.auth_base_url)
    with TestClient(create_app(settings)) as client:
        headers = {"Authorization": "Bearer token-rep"}
        group_id = client.post(
            "/api/v1/groups",
            headers=headers,
            json={"entity_id": "entity-recurring", "name": "Coral Recurrente"},
        ).json()["id"]

        created = client.post(
            "/api/v1/events",
            headers=headers,
            json={
                "group_id": group_id,
                "scope": "group",
                "kind": "rehearsal",
                "title": "Ensayo diario",
                "starts_at": "2030-01-10T19:30:00+01:00",
                "ends_at": "2030-01-10T21:30:00+01:00",
                "recurrence": "daily",
                "recurrence_until": "2030-01-12T23:59:59+01:00",
            },
        )
        assert created.status_code == 201, created.text
        first = created.json()
        assert first["is_series"] is True
        assert first["recurrence"] == "daily"
        assert first["creator_badge"] == "G"

        agenda = client.get("/api/v1/agenda", headers=headers).json()
        occurrences = [item for item in agenda["events"] if item["series_id"] == first["series_id"]]
        assert len(occurrences) == 3
        assert len({item["starts_at"][:10] for item in occurrences}) == 3

        updated = client.patch(
            f"/api/v1/events/{first['id']}",
            headers=headers,
            json={
                "group_id": group_id,
                "scope": "group",
                "kind": "rehearsal",
                "title": "Ensayo cambiado",
                "starts_at": "2030-01-20T18:00:00+01:00",
                "ends_at": "2030-01-20T20:00:00+01:00",
                "recurrence": "daily",
                "recurrence_until": "2030-01-22T23:59:59+01:00",
                "edit_scope": "series",
            },
        )
        assert updated.status_code == 200, updated.text
        assert updated.json()["title"] == "Ensayo cambiado"

        agenda = client.get("/api/v1/agenda", headers=headers).json()
        occurrences = [item for item in agenda["events"] if item["series_id"] == first["series_id"]]
        assert len(occurrences) == 3
        assert all(item["title"] == "Ensayo cambiado" for item in occurrences)
        assert all(item["starts_at"].startswith("2030-01-2") for item in occurrences)

        deleted = client.delete(
            f"/api/v1/events/{occurrences[0]['id']}?scope=series", headers=headers
        )
        assert deleted.status_code == 200
        assert deleted.json()["deleted"] == 3
        agenda = client.get("/api/v1/agenda", headers=headers).json()
        assert all(item["series_id"] != first["series_id"] for item in agenda["events"])


@pytest.mark.integration
def test_personal_event_badge_and_single_delete(integration_settings, monkeypatch):
    profiles = {"token-rep": _profile("rep-1", representative=True)}
    settings = replace(integration_settings, auth_base_url="https://auth.test")
    install_fake_auth(monkeypatch, profiles, settings.auth_base_url)
    with TestClient(create_app(settings)) as client:
        headers = {"Authorization": "Bearer token-rep"}
        created = client.post(
            "/api/v1/events",
            headers=headers,
            json={
                "scope": "personal",
                "kind": "note",
                "title": "Llamar al director",
                "starts_at": "2030-02-01T10:00:00+01:00",
            },
        )
        assert created.status_code == 201, created.text
        event = created.json()
        assert event["creator_badge"] == "P"
        assert event["group_id"] is None

        deleted = client.delete(f"/api/v1/events/{event['id']}", headers=headers)
        assert deleted.status_code == 200
        assert deleted.json()["deleted"] == 1

        # Verificar que el evento personal ya no aparece en la agenda
        agenda = client.get("/api/v1/agenda", headers=headers).json()
        personal_events = [e for e in agenda["events"] if e["id"] == event["id"]]
        assert personal_events == []

@pytest.mark.integration
def test_weekly_recurrence_falta_semanal(integration_settings, monkeypatch):
    """Una cita semanal (falta semanal) cae siempre en el mismo día de la semana."""
    profiles = {"token-rep": _profile("rep-1", representative=True)}
    settings = replace(integration_settings, auth_base_url="https://auth.test")
    install_fake_auth(monkeypatch, profiles, settings.auth_base_url)
    with TestClient(create_app(settings)) as client:
        headers = {"Authorization": "Bearer token-rep"}
        group_id = client.post(
            "/api/v1/groups",
            headers=headers,
            json={"entity_id": "entity-weekly", "name": "Coral Semanal"},
        ).json()["id"]

        created = client.post(
            "/api/v1/events",
            headers=headers,
            json={
                "group_id": group_id,
                "scope": "group",
                "kind": "rehearsal",
                "title": "Ensayo semanal",
                "starts_at": "2030-01-07T19:30:00+01:00",  # lunes
                "ends_at": "2030-01-07T21:30:00+01:00",
                "recurrence": "weekly",
                "recurrence_until": "2030-01-27T23:59:59+01:00",
            },
        )
        assert created.status_code == 201, created.text
        first = created.json()
        assert first["is_series"] is True
        assert first["recurrence"] == "weekly"

        agenda = client.get("/api/v1/agenda", headers=headers).json()
        occurrences = [item for item in agenda["events"] if item["series_id"] == first["series_id"]]
        days = sorted(item["starts_at"][:10] for item in occurrences)
        # 7, 14 y 21 de enero: todas lunes, separadas siete días.
        assert days == ["2030-01-07", "2030-01-14", "2030-01-21"]


@pytest.mark.integration
def test_unknown_recurrence_is_rejected(integration_settings, monkeypatch):
    """Sólo se aceptan las repeticiones soportadas por el servidor."""
    profiles = {"token-rep": _profile("rep-1", representative=True)}
    settings = replace(integration_settings, auth_base_url="https://auth.test")
    install_fake_auth(monkeypatch, profiles, settings.auth_base_url)
    with TestClient(create_app(settings)) as client:
        headers = {"Authorization": "Bearer token-rep"}
        group_id = client.post(
            "/api/v1/groups",
            headers=headers,
            json={"entity_id": "entity-bad-recurrence", "name": "Coral Rara"},
        ).json()["id"]
        response = client.post(
            "/api/v1/events",
            headers=headers,
            json={
                "group_id": group_id,
                "kind": "rehearsal",
                "title": "Ensayo imposible",
                "starts_at": "2030-01-07T19:30:00+01:00",
                "recurrence": "yearly",
            },
        )
        assert response.status_code == 422
