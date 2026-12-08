"""Pruebas unitarias: permisos de gestión de grupos y carga de partituras."""
from __future__ import annotations

import sqlite3
import pytest

from app.main import _can_upload_group_scores, _may_manage_group


def _db() -> sqlite3.Connection:
    conn = sqlite3.connect(":memory:")
    conn.row_factory = sqlite3.Row
    conn.executescript(
        """
        CREATE TABLE groups (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            kind TEXT DEFAULT 'coral',
            created_by TEXT,
            status TEXT DEFAULT 'active'
        );
        CREATE TABLE group_roles (
            id TEXT PRIMARY KEY,
            group_id TEXT NOT NULL,
            scope TEXT NOT NULL,
            code TEXT,
            name TEXT NOT NULL,
            active INTEGER DEFAULT 1
        );
        CREATE TABLE group_sections (
            id TEXT PRIMARY KEY,
            group_id TEXT NOT NULL,
            name TEXT NOT NULL,
            active INTEGER DEFAULT 1
        );
        CREATE TABLE group_members (
            id TEXT PRIMARY KEY,
            group_id TEXT NOT NULL,
            user_sub TEXT NOT NULL,
            role TEXT NOT NULL,
            status TEXT NOT NULL,
            musical_role_id TEXT,
            section_id TEXT,
            is_section_leader INTEGER DEFAULT 0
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
            created_at TEXT DEFAULT '2026-01-01T00:00:00Z',
            updated_at TEXT DEFAULT '2026-01-01T00:00:00Z'
        );
        """
    )
    conn.execute(
        "INSERT INTO groups (id, name, kind, created_by) "
        "VALUES ('g-personal', 'Mi espacio', 'personal', '11111111-2222-4333-8444-555555555555')"
    )
    conn.execute(
        "INSERT INTO groups (id, name, kind, created_by) "
        "VALUES ('g-coral', 'Coral Lo Rossinyol', 'coral', '99999999-2222-4333-8444-555555555555')"
    )
    conn.execute("INSERT INTO group_roles (id, group_id, scope, code, name) VALUES ('r-dir', 'g-coral', 'musical', 'direccion', 'Dirección musical')")
    conn.execute("INSERT INTO group_roles (id, group_id, scope, code, name) VALUES ('r-jc', 'g-coral', 'musical', 'jefe_cuerda', 'Jefe de cuerda')")
    conn.execute("INSERT INTO group_roles (id, group_id, scope, code, name) VALUES ('r-jefa', 'g-coral', 'musical', 'jefa_cuerda', 'Jefa de cuerda')")
    conn.execute("INSERT INTO group_roles (id, group_id, scope, code, name) VALUES ('r-cantor', 'g-coral', 'musical', 'cantor', 'Cantor')")

    # Manager, director, jefe de cuerda (por rol), jefa de cuerda (por part), miembro ordinario
    conn.execute("INSERT INTO group_members (id, group_id, user_sub, role, status) VALUES ('gm-mgr', 'g-coral', 'u-mgr', 'manager', 'active')")
    conn.execute("INSERT INTO group_members (id, group_id, user_sub, role, status, musical_role_id) VALUES ('gm-dir', 'g-coral', 'u-dir', 'member', 'active', 'r-dir')")
    conn.execute("INSERT INTO group_members (id, group_id, user_sub, role, status, musical_role_id) VALUES ('gm-jc', 'g-coral', 'u-jc', 'member', 'active', 'r-jc')")
    conn.execute("INSERT INTO group_members (id, group_id, user_sub, role, status, musical_role_id) VALUES ('gm-part', 'g-coral', 'u-part', 'member', 'active', 'r-cantor')")
    conn.execute("INSERT INTO group_member_parts (id, group_member_id, voice_code, voice_label, musical_role_id) VALUES ('p-jefa', 'gm-part', 'soprano', 'Soprano', 'r-jefa')")
    conn.execute("INSERT INTO group_members (id, group_id, user_sub, role, status, musical_role_id) VALUES ('gm-ord', 'g-coral', 'u-ord', 'member', 'active', 'r-cantor')")
    conn.commit()
    return conn


@pytest.mark.unit
def test_personal_group_owner_has_full_access() -> None:
    conn = _db()
    owner_profile = {"user_id": "11111111222243338444555555555555", "roles": ["user"]}
    other_profile = {"user_id": "u-ord", "roles": ["user"]}

    assert _may_manage_group(conn, "g-personal", owner_profile["user_id"], owner_profile) is True
    assert _can_upload_group_scores(conn, "g-personal", owner_profile["user_id"], owner_profile) is True
    assert _may_manage_group(conn, "g-personal", "u-ord", other_profile) is False
    assert _can_upload_group_scores(conn, "g-personal", "u-ord", other_profile) is False


@pytest.mark.unit
def test_coral_management_and_score_upload_matrix() -> None:
    conn = _db()
    user_prof = {"roles": ["user"]}
    admin_prof = {"roles": ["admin"]}

    # Admin global y gestor: gestión de datos corales + carga de partituras
    assert _may_manage_group(conn, "g-coral", "u-admin", admin_prof) is True
    assert _can_upload_group_scores(conn, "g-coral", "u-admin", admin_prof) is True
    assert _may_manage_group(conn, "g-coral", "u-mgr", user_prof) is True
    assert _can_upload_group_scores(conn, "g-coral", "u-mgr", user_prof) is True

    # Director musical y jefes/jefas de cuerda: carga de partituras SÍ, datos administrativos NO
    for uid in ("u-dir", "u-jc", "u-part"):
        assert _can_upload_group_scores(conn, "g-coral", uid, user_prof) is True, uid
        assert _may_manage_group(conn, "g-coral", uid, user_prof) is False, uid

    # Miembro ordinario: ni gestión ni carga de partituras
    assert _may_manage_group(conn, "g-coral", "u-ord", user_prof) is False
    assert _can_upload_group_scores(conn, "g-coral", "u-ord", user_prof) is False
