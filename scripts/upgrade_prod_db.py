"""Aplica migraciones MySQL pendientes a una base de datos Chorus (incluida producción).

Resumen: valida la conexión efectiva (base, usuario y MariaDB >= 10.4), hace una copia
con `mariadb-dump`/`mysqldump`, aplica las migraciones 001..043 en orden registrándolas
en `chorus_schema_migrations` y verifica las tablas resultantes. Sin `--apply` solo
muestra el plan; `--confirm-production` es obligatorio si la base no es de test.

Uso:
    CHORUS_DATABASE_URL=mysql+pymysql://... python scripts/upgrade_prod_db.py \
        --expect-database osap_chorus --backup-dir ~/backups
    CHORUS_DATABASE_URL=mysql+pymysql://... python scripts/upgrade_prod_db.py \
        --expect-database osap_chorus --backup-dir ~/backups --apply --confirm-production
"""
from __future__ import annotations

import argparse
import gzip
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path
from urllib.parse import urlparse

import pymysql
import sqlparse

ROOT = Path(__file__).resolve().parent.parent
MIGRATIONS_DIR = ROOT / "migrations" / "mysql"
MIGRATIONS = [
    "001_schema.sql",
    "004_material_library.sql",
    "005_material_groups.sql",
    "006_group_articles_tables.sql",
    "017_fix_group_articles_fk.sql",
    "007_events_series_index.sql",
    "016_coral_group_fields.sql",
    "018_group_types.sql",
    "019_groups_type_code.sql",
    "020_group_members_granted_by.sql",
    "021_group_history.sql",
    "022_group_articles_scope.sql",
    "023_section_templates.sql",
    "024_role_templates.sql",
    "025_authorizations.sql",
    "026_performances.sql",
    "027_performance_groups.sql",
    "028_fix_group_articles_group_id_nullable.sql",
    "029_create_group_roles.sql",
    "030_create_group_social_links.sql",
    "031_create_legacy_uploads.sql",
    "032_create_activity_log.sql",
    "033_add_group_role_refs_to_members.sql",
    "034_unify_group_member_roles.sql",
    "035_preparation_works.sql",
    "036_add_notification_preferences.sql",
    "037_spaces.sql",
    "038_preparation_work_items.sql",
    "039_preparation_work_files.sql",
    "040_migrate_preparation_works_to_spaces.sql",
    "041_consolidate_spaces.sql",
    "042_personal_projects.sql",
    "043_prep_file_purpose_midi.sql",
    "044_prep_file_purpose_lyrics.sql",
    "045_group_member_join_requests.sql",
    "046_group_member_section_leader.sql",
    "047_section_leader_role.sql",
    "048_prep_file_item.sql",
    "049_group_member_parts.sql",
]
REQUIRED_TABLES = {
    "works", "resources", "files", "creation_drafts", "editor_source_tokens",
    "library_items", "collections", "collection_items", "oidc_states",
    "groups", "group_members", "events", "event_groups", "event_rsvps",
    "entity_leads", "messages", "event_targets", "message_recipients",
    "group_sections", "group_articles", "group_article_media", "group_roles",
    "group_social_links", "legacy_uploads", "activity_log", "performances",
    "performance_groups", "spaces", "preparation_works", "preparation_work_items",
    "preparation_work_files", "chorus_schema_migrations",
}


class UpgradeError(RuntimeError):
    pass


def fail(message: str) -> None:
    print(f"\nERROR: {message}", file=sys.stderr)
    raise SystemExit(1)


def parse_url(url: str) -> dict[str, str]:
    parsed = urlparse(url.replace("+pymysql", ""))
    return {
        "host": parsed.hostname or "127.0.0.1",
        "port": str(parsed.port or 3306),
        "user": parsed.username or "",
        "password": parsed.password or "",
        "database": (parsed.path or "").lstrip("/"),
    }


def connect(info: dict[str, str]):
    return pymysql.connect(
        host=info["host"],
        port=int(info["port"]),
        user=info["user"],
        password=info["password"],
        database=info["database"],
        charset="utf8mb4",
        cursorclass=pymysql.cursors.DictCursor,
        autocommit=False,
    )


def guard(conn, expect_database: str) -> None:
    with conn.cursor() as cur:
        cur.execute("SELECT DATABASE() AS db, CURRENT_USER() AS usr, @@version AS ver")
        row = cur.fetchone()
    print(f"Base: {row['db']}   Usuario: {row['usr']}   Servidor: {row['ver']}")
    if row["db"] != expect_database:
        fail(f"base efectiva {row['db']!r} != {expect_database!r}")
    if "mariadb" not in str(row["ver"]).lower():
        fail(f"el servidor no es MariaDB ({row['ver']!r})")
    parts = str(row["ver"]).split(".")
    try:
        major, minor = int(parts[0]), int(parts[1])
    except (IndexError, ValueError):
        fail(f"versión MariaDB no reconocida ({row['ver']!r})")
    if (major, minor) < (10, 4):
        fail(f"MariaDB {row['ver']!r} es anterior a 10.4")


def backup(info: dict[str, str], backup_dir: Path) -> Path:
    binary = shutil.which("mariadb-dump") or shutil.which("mysqldump")
    if not binary:
        raise UpgradeError("No se encontró mariadb-dump ni mysqldump")
    backup_dir.mkdir(parents=True, exist_ok=True)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    out = backup_dir / f"{info['database']}-{stamp}.sql.gz"
    env = dict(os.environ)
    if info["password"]:
        env["MYSQL_PWD"] = info["password"]
    cmd = [
        binary,
        f"--host={info['host']}",
        f"--port={info['port']}",
        f"--user={info['user']}",
        "--single-transaction",
        "--quick",
        "--routines",
        "--triggers",
        "--events",
        "--default-character-set=utf8mb4",
        info["database"],
    ]
    raw = out.with_suffix(".sql")
    with open(raw, "wb") as fh:
        result = subprocess.run(cmd, stdout=fh, stderr=subprocess.PIPE, env=env, check=False)
    if result.returncode != 0:
        tail = (result.stderr or b"").decode("utf-8", errors="replace")[-500:]
        raw.unlink(missing_ok=True)
        raise UpgradeError(f"{binary} falló: {tail}")
    if not raw.exists() or raw.stat().st_size == 0:
        raise UpgradeError("el volcado no generó fichero o está vacío")
    with open(raw, "rb") as src, gzip.open(out, "wb") as dst:
        shutil.copyfileobj(src, dst)
    raw.unlink(missing_ok=True)
    if out.read_bytes()[:2] != b"\x1f\x8b":
        raise UpgradeError("el volcado no es gzip")
    print(f"Copia de seguridad: {out} ({out.stat().st_size} bytes)")
    return out


def ensure_migrations_table(conn) -> set[str]:
    with conn.cursor() as cur:
        cur.execute(
            "CREATE TABLE IF NOT EXISTS chorus_schema_migrations ("
            "name VARCHAR(191) NOT NULL PRIMARY KEY, applied_at VARCHAR(64) NOT NULL"
            ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
        )
        conn.commit()
        cur.execute("SELECT name FROM chorus_schema_migrations")
        return {row["name"] for row in cur.fetchall()}


def table_names(conn) -> set[str]:
    with conn.cursor() as cur:
        cur.execute(
            "SELECT TABLE_NAME FROM information_schema.TABLES "
            "WHERE TABLE_SCHEMA = DATABASE()"
        )
        return {row["TABLE_NAME"] for row in cur.fetchall()}


def mark(conn, name: str, applied_at: str = "upgrade") -> None:
    with conn.cursor() as cur:
        cur.execute(
            "INSERT IGNORE INTO chorus_schema_migrations (name, applied_at) VALUES (%s, %s)",
            (name, applied_at),
        )
    conn.commit()


def apply_script(conn, script: str) -> None:
    with conn.cursor() as cur:
        for statement in sqlparse.split(script):
            sql = statement.strip()
            if sql:
                cur.execute(sql)
    conn.commit()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database-url", default=os.environ.get("CHORUS_DATABASE_URL", ""))
    parser.add_argument("--expect-database", required=True)
    parser.add_argument("--backup-dir", type=Path, default=Path("backups"))
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--confirm-production", action="store_true")
    parser.add_argument("--skip-backup", action="store_true")
    args = parser.parse_args()

    if not args.database_url:
        fail("falta --database-url o CHORUS_DATABASE_URL")
    info = parse_url(args.database_url)
    if info["database"] != args.expect_database:
        fail(f"la URL apunta a {info['database']!r}, no a {args.expect_database!r}")
    if args.apply and not args.confirm_production and args.expect_database != "osap_chorus_migtest":
        fail("para aplicar fuera de la base de ensayo hace falta --confirm-production")

    conn = connect(info)
    try:
        guard(conn, args.expect_database)
        tables = table_names(conn)
        if "groups" not in tables and "chorus_schema_migrations" in tables:
            fail("hay historial de migraciones pero no la tabla base groups")
        registered = ensure_migrations_table(conn)

        legacy = "groups" in tables
        if legacy:
            for name in ("mysql_schema_v1", "001_schema.sql"):
                if name not in registered:
                    mark(conn, name, "legacy-baseline")
            registered = ensure_migrations_table(conn)

        pending = [name for name in MIGRATIONS if name not in registered]
        print(f"Motor: MariaDB   Tablas: {len(tables)}   Pendientes: {len(pending)}")
        for name in pending:
            print(f"  - {name}")
        if not pending:
            print("No hay migraciones pendientes.")
            return
        if not args.apply:
            print("\nDry-run: no se ha modificado nada (usa --apply).")
            return

        if not args.skip_backup:
            backup(info, args.backup_dir)

        for name in pending:
            path = MIGRATIONS_DIR / name
            if not path.exists():
                fail(f"no existe el fichero de migración {path}")
            print(f"\n--- Aplicando {name} ---")
            try:
                apply_script(conn, path.read_text("utf-8"))
            except Exception as exc:  # noqa: BLE001 - cualquier fallo aborta la migración
                conn.rollback()
                fail(
                    f"migración {name} FALLÓ: {exc}\n"
                    "El DDL de MariaDB no es transaccional: restaura la copia antes de reintentar."
                )
            mark(conn, name)
            print("OK")

        final_tables = table_names(conn)
        missing = REQUIRED_TABLES - final_tables
        print(f"\nTablas finales: {len(final_tables)}")
        if missing:
            fail(f"faltan tablas tras migrar: {sorted(missing)}")
        print("Verificación de tablas: OK")
    finally:
        conn.close()


if __name__ == "__main__":
    main()


