"""Rellena cargos, roles musicales, secciones y tipo en grupos existentes.

Resumen: recorre los grupos y crea el catálogo mínimo (presidente, secretaría,
tesorería, vocal, dirección, subdirección, preparación, piano; soprano, alto,
tenor, bajo) sin duplicar filas. Marca como coral los grupos de tipo `grupo`
que aún no tienen `type_code`. Idempotente; no borra datos.

Uso:
    CHORUS_DATABASE_URL=... CHORUS_CONFIG=osap.toml \
        python scripts/backfill_group_defaults.py
"""
from __future__ import annotations

from app.config import Settings
from app.main import _connect, _seed_group_defaults, utcnow


def main() -> None:
    cfg = Settings.load()
    with _connect(cfg) as conn:
        conn.execute(
            "INSERT IGNORE INTO group_types (code, parent_code, name, kind, sort_order) "
            "VALUES (?,?,?,?,?)",
            ("coral", None, "Coral", "coral", 10),
        )
        conn.execute(
            "UPDATE groups SET type_code = 'coral' "
            "WHERE type_code IS NULL AND kind IN ('grupo', 'coral')"
        )
        conn.execute(
            "UPDATE groups SET formation_type = 'coral' "
            "WHERE formation_type IS NULL AND kind IN ('grupo', 'coral')"
        )
        rows = conn.execute("SELECT id FROM groups").fetchall()
        for row in rows:
            _seed_group_defaults(conn, row["id"], utcnow())
        conn.commit()
        print(f"Grupos procesados: {len(rows)}")


if __name__ == "__main__":
    main()
