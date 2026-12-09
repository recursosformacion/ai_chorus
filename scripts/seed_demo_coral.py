r"""Siembra una coral de demostración completa en DEV (idempotente, nunca en producción).

Crea (o reinicia limpiamente) la coral «Coral Armonía Demo» en `osap_chorus` dev con:
  - 10 usuarios (el usuario real de dev como Director + 9 coralistas en Soprano, Contralto, Tenor y Bajo)
  - 8 obras en «Lo que estamos preparando» con 5 ficheros reales por obra (40 ficheros en disco):
      * 1 partitura PDF válida
      * 4 audios WAV reproducibles (Soprano, Contralto, Tenor, Bajo) en su tesitura real
  - 5 ensayos semanales (1 día/semana) con RSVPs y comentarios de asistencia
  - 6 mensajes del Director a todos los miembros con estados de lectura

Uso (solo dev):
    D:\Proyectos\AI_OSAP\Chorus\.venv\Scripts\python.exe scripts/seed_demo_coral.py
"""
from __future__ import annotations

import hashlib
import math
import os
import struct
import sys
import uuid
import wave
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from app.config import Settings  # noqa: E402
from app.db import _MySQLConnection  # noqa: E402

GROUP_ID = "de00a1b2c3d4e5f6"
DIRECTOR_SUB = "138ce0ad-2a53-4294-be7d-7e8656087ae0"
SERIES_ID = "de005e71e5000001"

DEMO_MEMBERS = [
    # (user_sub, display_name, role, voice_code, voice_label, is_section_leader, extra_parts)
    (DIRECTOR_SUB, "Miguel (Director)", "manager", None, None, 0, []),
    ("15953079-990a-4ca0-8d03-c5eecfead062", "Laura Martínez", "member", "soprano", "Soprano", 1, []),
    ("11419c29-fe75-4679-9f3f-977390f1d88a", "Carmen Vidal", "member", "soprano", "Soprano", 0, []),
    ("7725b5d7-d878-4d84-9d01-76f1a6261934", "Sofía Navarro", "member", "soprano", "Soprano", 0, []),
    ("26040022-bf24-4ec5-9c77-4c0cfc264eee", "Marta Soler", "member", "alto", "Contralto", 1, []),
    ("f6d70c82-9a45-4acc-9cbd-8d3c52b17b37", "Elena Ruiz", "member", "alto", "Contralto", 0, []),
    ("7d28aa31-e58a-48b0-ae37-aa7b30ea06d1", "Carlos Giménez", "member", "tenor", "Tenor", 1, []),
    ("ec9f9484-244d-4402-88e2-040efe44adc1", "Jordi Serra", "member", "tenor", "Tenor", 0, []),
    ("f49a8f16-4d7b-4ca8-942f-c4242b202449", "David Torres", "member", "bass", "Bajo", 1, [("tenor", "Tenor")]),
    ("be121c30-ff96-4113-aee3-2c7258812c6b", "Pablo Morales", "member", "bass", "Bajo", 0, [("trompeta", "Trompeta")]),
]

DEMO_WORKS = [
    ("Ave Verum Corpus (KV 618)", "W. A. Mozart", "Trabajar legato en compases 22-30 y afinación en la modulación."),
    ("Cantique de Jean Racine (Op. 11)", "Gabriel Fauré", "Respiración escalonada en frases largas; entrada suave de bajos."),
    ("Locus Iste", "Anton Bruckner", "Cuidar el crescendo en el compás 29 y la afinación del acorde final."),
    ("O Magnum Mysterium", "Tomás Luis de Victoria", "Polifonía a capella: claridad en las entradas imitativas."),
    ("Hallelujah (El Mesías)", "G. F. Händel", "Articulación limpia en las semicorcheas de Tenores y Bajos."),
    ("Va, pensiero (Nabucco)", "Giuseppe Verdi", "Unísono inicial muy piano; gran arco dinámico en el clímax."),
    ("El Rossinyol", "Tradicional catalana (arr. F. Civil)", "Balance entre melodía de Soprano y acompañamiento en boca chiusa."),
    ("Signore delle cime", "Bepi De Marzi", "Tempo reposado, dicción italiana cuidada y pianissimo final."),
]

# Frecuencias melódicas suaves (Hz) por cuerda para generar audios WAV reales diferenciados
VOICE_MELODIES = {
    "Soprano": [523.25, 587.33, 659.25, 698.46, 783.99, 659.25, 587.33, 523.25],
    "Contralto": [392.00, 440.00, 493.88, 523.25, 493.88, 440.00, 392.00, 349.23],
    "Tenor": [261.63, 293.66, 329.63, 349.23, 392.00, 329.63, 293.66, 261.63],
    "Bajo": [130.81, 146.83, 164.81, 174.61, 196.00, 164.81, 146.83, 130.81],
}


def _slug(text: str) -> str:
    out = []
    for ch in text.lower():
        if ch.isalnum():
            out.append(ch)
        elif out and out[-1] != "_":
            out.append("_")
    return "".join(out).strip("_")[:40] or "obra"


def _write_wav(path: Path, freqs: list[float], work_index: int) -> tuple[int, str]:
    """Genera un archivo WAV real (PCM 16-bit mono 22050Hz, ~4.8s) con timbre coral suave."""
    path.parent.mkdir(parents=True, exist_ok=True)
    sr = 22050
    note_dur = 0.6
    # Ligera transposición por obra para que cada obra suene distinta
    transpose = 2 ** (((work_index % 5) - 2) / 12.0)
    frames = bytearray()
    for base_f in freqs:
        f = base_f * transpose
        n_samples = int(sr * note_dur)
        for i in range(n_samples):
            t = i / sr
            # Envolvente suave (ataque + caída)
            env = min(1.0, i / (sr * 0.06)) * min(1.0, (n_samples - i) / (sr * 0.08))
            val = (
                0.65 * math.sin(2.0 * math.pi * f * t)
                + 0.25 * math.sin(2.0 * math.pi * 2.0 * f * t)
                + 0.10 * math.sin(2.0 * math.pi * 3.0 * f * t)
            )
            sample = max(-32767, min(32767, int(val * env * 14000)))
            frames.extend(struct.pack("<h", sample))

    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(bytes(frames))

    raw = path.read_bytes()
    return len(raw), hashlib.sha256(raw).hexdigest()


def _pdf_escape(s: str) -> str:
    # Solo ASCII seguro para fuente estándar Helvetica en PDF mínimo
    repl = (
        ("á", "a"), ("é", "e"), ("í", "i"), ("ó", "o"), ("ú", "u"), ("ñ", "n"),
        ("Á", "A"), ("É", "E"), ("Í", "I"), ("Ó", "O"), ("Ú", "U"), ("Ñ", "N"),
        ("ç", "c"), ("à", "a"), ("è", "e"), ("ò", "o"), ("ï", "i"), ("ü", "u"),
        ("ä", "a"), ("ö", "o"), ("«", '"'), ("»", '"'), ("·", "-"),
    )
    for a, b in repl:
        s = s.replace(a, b)
    s = "".join(ch if 32 <= ord(ch) <= 126 else " " for ch in s)
    return s.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def _write_pdf(path: Path, title: str, composer: str, notes: str, *, work_index: int = 0) -> tuple[int, str]:
    """Usa un PDF real multipágina de partitura local si existe; si no, genera uno válido."""
    path.parent.mkdir(parents=True, exist_ok=True)
    real_pdfs = sorted(
        p for p in (ROOT / "var" / "private" / "preparation").rglob("*.pdf")
        if GROUP_ID not in str(p) and p.stat().st_size > 30000
    )
    if real_pdfs:
        src = real_pdfs[(work_index - 1) % len(real_pdfs)]
        raw = src.read_bytes()
        path.write_bytes(raw)
        return len(raw), hashlib.sha256(raw).hexdigest()
    lines = [
        ("F1", 20, 72, 750, _pdf_escape(title)),
        ("F1", 13, 72, 722, _pdf_escape(f"Compositor: {composer}")),
        ("F1", 11, 72, 694, "Coral Armonia Demo - Partitura de estudio SATB (Entorno DEV)"),
        ("F1", 10, 72, 660, _pdf_escape(f"Notas de direccion: {notes}")),
        ("F1", 11, 72, 610, "Soprano   | -------------------------------------------------------- |"),
        ("F1", 11, 72, 585, "Contralto | -------------------------------------------------------- |"),
        ("F1", 11, 72, 560, "Tenor     | -------------------------------------------------------- |"),
        ("F1", 11, 72, 535, "Bajo      | -------------------------------------------------------- |"),
        ("F1", 9, 72, 480, "Archivo PDF de demostracion generado automaticamente por seed_demo_coral.py"),
    ]
    stream_parts = ["BT"]
    for font, size, x, y, txt in lines:
        stream_parts.append(f"/{font} {size} Tf 1 0 0 1 {x} {y} Tm ({txt}) Tj")
    stream_parts.append("ET")
    stream = "\n".join(stream_parts).encode("ascii")

    objs = [
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
        b"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj\n",
        b"4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
        f"5 0 obj << /Length {len(stream)} >> stream\n".encode("ascii") + stream + b"\nendstream endobj\n",
    ]
    out = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objs:
        offsets.append(len(out))
        out.extend(obj)
    xref_pos = len(out)
    out.extend(f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode("ascii"))
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    out.extend(
        f"trailer << /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii")
    )
    path.write_bytes(bytes(out))
    return len(out), hashlib.sha256(out).hexdigest()


def main() -> int:
    if Path("/home/ocw/openmusicrepository.com").exists():
        print("ERROR: Este script es exclusivamente para DEV. Abortando en producción.")
        return 2

    db_url_file = Path(os.environ.get("LOCALAPPDATA", "")) / "osap-dev" / "chorus-db-url.txt"
    if not db_url_file.exists():
        print(f"ERROR: No se encontró {db_url_file}")
        return 2
    db_url = db_url_file.read_text(encoding="utf-8").strip()

    settings = Settings.load(ROOT / "osap.toml")
    storage_root = (ROOT / settings.storage_root).resolve()
    storage_root.mkdir(parents=True, exist_ok=True)

    now = datetime.now(timezone.utc)
    now_iso = now.isoformat()
    conn = _MySQLConnection(db_url)

    try:
        # 0. Limpieza idempotente de ejecuciones previas de la coral demo
        old_pws = [
            r["id"]
            for r in conn.execute(
                "SELECT id FROM preparation_works WHERE space_id = ?", (GROUP_ID,)
            ).fetchall()
        ]
        for pw_id in old_pws:
            fids = [
                r["file_id"]
                for r in conn.execute(
                    "SELECT file_id FROM preparation_work_files WHERE preparation_work_id = ?",
                    (pw_id,),
                ).fetchall()
            ]
            conn.execute("DELETE FROM preparation_work_files WHERE preparation_work_id = ?", (pw_id,))
            conn.execute("DELETE FROM preparation_work_items WHERE preparation_work_id = ?", (pw_id,))
            conn.execute("DELETE FROM preparation_works WHERE id = ?", (pw_id,))
            for fid in fids:
                conn.execute("DELETE FROM files WHERE id = ?", (fid,))
            conn.execute("DELETE FROM resources WHERE work_id = ?", (f"pw-{pw_id}",))
            conn.execute("DELETE FROM works WHERE id = ?", (f"pw-{pw_id}",))

        old_ev = [
            r["id"]
            for r in conn.execute("SELECT id FROM events WHERE group_id = ?", (GROUP_ID,)).fetchall()
        ]
        for eid in old_ev:
            conn.execute("DELETE FROM event_rsvps WHERE event_id = ?", (eid,))
            conn.execute("DELETE FROM event_groups WHERE event_id = ?", (eid,))
            conn.execute("DELETE FROM event_targets WHERE event_id = ?", (eid,))
            conn.execute("DELETE FROM events WHERE id = ?", (eid,))

        old_msgs = [
            r["id"]
            for r in conn.execute("SELECT id FROM messages WHERE group_id = ?", (GROUP_ID,)).fetchall()
        ]
        for mid in old_msgs:
            conn.execute("DELETE FROM message_recipients WHERE message_id = ?", (mid,))
            conn.execute("DELETE FROM messages WHERE id = ?", (mid,))

        old_gm = [
            r["id"]
            for r in conn.execute("SELECT id FROM group_members WHERE group_id = ?", (GROUP_ID,)).fetchall()
        ]
        for gmid in old_gm:
            conn.execute("DELETE FROM group_member_parts WHERE group_member_id = ?", (gmid,))
        conn.execute("DELETE FROM group_members WHERE group_id = ?", (GROUP_ID,))
        conn.execute("DELETE FROM group_sections WHERE group_id = ?", (GROUP_ID,))
        conn.execute("DELETE FROM group_roles WHERE group_id = ?", (GROUP_ID,))
        conn.execute("DELETE FROM spaces WHERE id = ?", (GROUP_ID,))
        conn.execute("DELETE FROM `groups` WHERE id = ?", (GROUP_ID,))

        # 1. Crear grupo + espacio
        conn.execute(
            """
            INSERT INTO `groups` (
              id, entity_id, name, timezone, created_by, join_code, created_at, updated_at,
              slug, kind, description, status, locality, region, country_code, venue,
              formation_type, member_count, language, repertoire
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                GROUP_ID,
                GROUP_ID,
                "Coral Armonía Demo",
                "Europe/Madrid",
                DIRECTOR_SUB,
                "DEMO2026",
                now_iso,
                now_iso,
                "coral-armonia-demo",
                "coral",
                "Coral polifónica mixta de demostración (entorno DEV) con repertorio SATB, ensayos semanales y comunicación interna.",
                "active",
                "Barcelona",
                "Cataluña",
                "ES",
                "Centro Cívico Armonía",
                "SATB",
                len(DEMO_MEMBERS),
                '["es", "ca"]',
                '["Polifonía sacra", "Clásica", "Tradicional catalana"]',
            ),
        )
        conn.execute(
            """
            INSERT INTO spaces (id, space_type, owner_sub, group_id, name, description, created_at, updated_at)
            VALUES (?, 'group', NULL, ?, ?, ?, ?, ?)
            """,
            (
                GROUP_ID,
                GROUP_ID,
                "Coral Armonía Demo",
                "Espacio de trabajo y ensayo de Coral Armonía Demo",
                now_iso,
                now_iso,
            ),
        )

        # 2. Secciones vocales y roles
        section_ids: dict[str, str] = {}
        for idx, (code, label) in enumerate(
            [("soprano", "Soprano"), ("alto", "Contralto"), ("tenor", "Tenor"), ("bass", "Bajo")],
            start=1,
        ):
            sid = f"de00sec{idx:09d}"
            section_ids[code] = sid
            conn.execute(
                """
                INSERT INTO group_sections (id, group_id, code, name, scope, sort_order, active, created_at, updated_at)
                VALUES (?, ?, ?, ?, 'section', ?, 1, ?, ?)
                """,
                (sid, GROUP_ID, code, label, idx, now_iso, now_iso),
            )

        role_ids: dict[str, str] = {}
        for idx, (scope, code, label) in enumerate(
            [
                ("admin", "director", "Dirección"),
                ("musical", "cantante", "Cantante"),
                ("musical", "jefe_cuerda", "Jefe de cuerda"),
            ],
            start=1,
        ):
            rid = f"de00rol{idx:09d}"
            role_ids[code] = rid
            conn.execute(
                """
                INSERT INTO group_roles (id, legacy_id, group_id, scope, code, name, sort_order, active, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
                """,
                (rid, rid, GROUP_ID, scope, code, label, idx, now_iso, now_iso),
            )

        # 3. 10 miembros (Director + 9 coralistas SATB, con puestos adicionales de ejemplo)
        for idx, (sub, dname, role, vcode, vlabel, is_leader, extra_parts) in enumerate(DEMO_MEMBERS, start=1):
            gmid = f"de00mem{idx:09d}"
            sec_id = section_ids.get(vcode) if vcode else None
            admin_rid = role_ids["director"] if role == "manager" else None
            mus_rid = role_ids["jefe_cuerda"] if is_leader else (role_ids["cantante"] if vcode else None)
            conn.execute(
                """
                INSERT INTO group_members (
                  id, group_id, user_sub, role, status, voice_code, voice_label, section,
                  joined_at, updated_at, display_name, admin_role_id, musical_role_id,
                  section_id, is_section_leader, notify_email, notify_osap, join_method
                ) VALUES (?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 'demo_seed')
                """,
                (
                    gmid, GROUP_ID, sub, role, vcode, vlabel, vlabel,
                    now_iso, now_iso, dname, admin_rid, mus_rid, sec_id, is_leader,
                ),
            )
            if vcode:
                conn.execute(
                    """
                    INSERT INTO group_member_parts (
                      id, group_member_id, section_id, voice_code, voice_label,
                      musical_role_id, is_section_leader, is_primary, active, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)
                    """,
                    (
                        f"de00prt{idx:09d}", gmid, sec_id, vcode, vlabel,
                        mus_rid, is_leader, now_iso, now_iso,
                    ),
                )
            for ep_idx, (ep_code, ep_label) in enumerate(extra_parts, start=1):
                ep_sec = section_ids.get(ep_code)
                conn.execute(
                    """
                    INSERT INTO group_member_parts (
                      id, group_member_id, section_id, voice_code, voice_label,
                      musical_role_id, is_section_leader, is_primary, active, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, 0, 0, 1, ?, ?)
                    """,
                    (
                        f"de00ep{idx:04d}{ep_idx:06d}", gmid, ep_sec, ep_code, ep_label,
                        role_ids["cantante"], now_iso, now_iso,
                    ),
                )

        # 4. 8 obras en "Lo que estamos preparando" con Partitura PDF + 4 audios WAV SATB
        total_files = 0
        for w_idx, (title, composer, notes) in enumerate(DEMO_WORKS, start=1):
            pw_id = f"de00pw{w_idx:026d}"
            work_id = f"pw-{pw_id}"
            folder_rel = f"preparation/{GROUP_ID}/{pw_id}"
            disk_dir = storage_root / "preparation" / GROUP_ID / pw_id
            slug = _slug(title)

            conn.execute(
                """
                INSERT INTO preparation_works (
                  id, space_id, title, composer, folder_path, status, destination_type,
                  event_name, notes, created_by, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, 'preparing', 'concert', ?, ?, ?, ?, ?)
                """,
                (
                    pw_id, GROUP_ID, title, composer, folder_rel,
                    "Concierto de Primavera (Demo)", notes, DIRECTOR_SUB, now_iso, now_iso,
                ),
            )

            # Partitura PDF + 4 audios SATB
            spec_list: list[tuple[str, str, str, str, int, str, str]] = []
            pdf_disk_name = f"{slug}_partitura.pdf"
            pdf_size, pdf_sha = _write_pdf(disk_dir / pdf_disk_name, title, composer, notes, work_index=w_idx)
            spec_list.append(
                ("score", "Partitura general", f"{title} - Partitura SATB.pdf", "application/pdf", pdf_size, pdf_sha, pdf_disk_name)
            )

            for voice_name, freqs in VOICE_MELODIES.items():
                wav_disk_name = f"{slug}_{voice_name.lower()}.wav"
                wav_size, wav_sha = _write_wav(disk_dir / wav_disk_name, freqs, w_idx)
                spec_list.append(
                    ("audio", voice_name, f"{title} - Audio {voice_name}.wav", "audio/wav", wav_size, wav_sha, wav_disk_name)
                )

            first_res_id = f"de00res{w_idx:02d}01" + "0" * 21
            conn.execute(
                """
                INSERT INTO works (id, title, description, created_at, updated_at, required_resource_id, owner_sub)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (work_id, f"Archivos de {title}", notes, now_iso, now_iso, first_res_id, DIRECTOR_SUB),
            )

            for f_idx, (purpose, part_label, display_name, mime, size_b, sha, disk_name) in enumerate(spec_list, start=1):
                res_id = first_res_id if f_idx == 1 else f"de00res{w_idx:02d}{f_idx:02d}" + "0" * 21
                file_id = f"de00fil{w_idx:02d}{f_idx:02d}" + "0" * 21
                pwf_id = f"de00pwf{w_idx:02d}{f_idx:02d}" + "0" * 21
                storage_ptr = str(Path("preparation") / GROUP_ID / pw_id / disk_name)

                conn.execute(
                    """
                    INSERT INTO resources (
                      id, work_id, resource_type, title, created_at, updated_at,
                      required_file_id, part_label, material_status, group_id
                    ) VALUES (?, ?, 'preparation_file', ?, ?, ?, ?, ?, 'registered', ?)
                    """,
                    (res_id, work_id, display_name, now_iso, now_iso, file_id, part_label, GROUP_ID),
                )
                conn.execute(
                    """
                    INSERT INTO files (
                      id, resource_id, name, mime_type, size_bytes, status, sha256,
                      storage_pointer, created_at, updated_at, folder_path, display_name, original_name
                    ) VALUES (?, ?, ?, ?, ?, 'registered', ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        file_id, res_id, display_name, mime, size_b, sha,
                        storage_ptr, now_iso, now_iso, folder_rel, display_name, display_name,
                    ),
                )
                conn.execute(
                    """
                    INSERT INTO preparation_work_files (
                      id, preparation_work_id, file_id, preparation_work_item_id, purpose, sort_order, created_at
                    ) VALUES (?, ?, ?, NULL, ?, ?, ?)
                    """,
                    (pwf_id, pw_id, file_id, purpose, f_idx, now_iso),
                )
                total_files += 1

        # 5. Agenda: 5 ensayos semanales (todos los miércoles 19:30-21:30)
        # Buscar el próximo miércoles (weekday() == 2)
        days_ahead = (2 - now.weekday()) % 7
        if days_ahead == 0:
            days_ahead = 7
        first_rehearsal = (now + timedelta(days=days_ahead)).replace(hour=18, minute=30, second=0, microsecond=0)
        until_iso = (first_rehearsal + timedelta(weeks=5)).isoformat()

        rehearsal_plans = [
            ("Ensayo semanal 1 · Lectura Ave Verum y Locus Iste", "Calentamiento 15 min. Lectura por cuerdas de Ave Verum Corpus y Locus Iste."),
            ("Ensayo semanal 2 · Cantique de Jean Racine y Victoria", "Trabajo de respiración en Fauré y polifonía imitativa en O Magnum Mysterium."),
            ("Ensayo semanal 3 · Hallelujah y Va, pensiero", "Cuerdas separadas los primeros 30 min (Tenores/Bajos en Hallelujah) y tutti final."),
            ("Ensayo semanal 4 · El Rossinyol y Signore delle cime", "Dinámicas piano, boca chiusa y empaste de todo el repertorio."),
            ("Ensayo semanal 5 · Ensayo general de las 8 obras", "Pasada completa en orden de concierto. Traer carpetas negras."),
        ]

        rsvp_patterns = ["going", "going", "going", "going", "going", "going", "going", "maybe", "going", "not_going"]
        for r_idx, (r_title, r_notes) in enumerate(rehearsal_plans):
            ev_id = f"de00ev{r_idx + 1:026d}"
            start_dt = first_rehearsal + timedelta(weeks=r_idx)
            end_dt = start_dt + timedelta(hours=2)
            conn.execute(
                """
                INSERT INTO events (
                  id, group_id, entity_id, scope, kind, title, starts_at, ends_at,
                  location, notes, created_by, created_at, updated_at,
                  recurrence, recurrence_until, series_id, creator_badge
                ) VALUES (?, ?, ?, 'group', 'rehearsal', ?, ?, ?, ?, ?, ?, ?, ?, 'weekly', ?, ?, 'D')
                """,
                (
                    ev_id, GROUP_ID, GROUP_ID, r_title,
                    start_dt.isoformat(), end_dt.isoformat(),
                    "Sala Polivalente · Centro Cívico Armonía", r_notes,
                    DIRECTOR_SUB, now_iso, now_iso, until_iso, SERIES_ID,
                ),
            )
            conn.execute(
                "INSERT INTO event_groups (event_id, group_id) VALUES (?, ?)",
                (ev_id, GROUP_ID),
            )
            for m_idx, (sub, *_rest) in enumerate(DEMO_MEMBERS):
                st = rsvp_patterns[(m_idx + r_idx) % len(rsvp_patterns)]
                if sub == DIRECTOR_SUB:
                    st = "going"
                comment = "Llego 10 min tarde por trabajo." if st == "maybe" else ("Viaje de trabajo esta semana." if st == "not_going" else None)
                conn.execute(
                    """
                    INSERT INTO event_rsvps (event_id, user_sub, status, comment, updated_at)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (ev_id, sub, st, comment, now_iso),
                )

        # 6. Mensajes del Director a todos los miembros
        demo_messages = [
            (
                "Bienvenidos al nuevo trimestre de Coral Armonía Demo",
                "¡Hola a todos! Ya tenemos abierto el repertorio de primavera con 8 obras preciosas. Por favor, revisad vuestra cuerda asignada y echad un vistazo al calendario de los próximos 5 miércoles.",
                5,
            ),
            (
                "Audios de Soprano, Contralto, Tenor y Bajo ya disponibles",
                "He subido a «Lo que estamos preparando» la partitura PDF y los audios individuales de cada voz para las 8 obras. Os recomiendo escuchar vuestra cuerda al menos una vez antes del próximo ensayo.",
                4,
            ),
            (
                "Plan del Ensayo 1: Ave Verum Corpus y Locus Iste",
                "Este miércoles empezamos puntuales a las 19:30 (hora local) en el Centro Cívico Armonía. Trabajaremos especialmente los compases 22-30 de Mozart y el crescendo central de Bruckner.",
                3,
            ),
            (
                "Aviso para Tenores y Bajos sobre el Hallelujah",
                "Chicos, dedicaremos los primeros 20 minutos del tercer ensayo a limpiar las entradas en semicorcheas del Hallelujah. Practicad con el audio de vuestra cuerda para venir rodados.",
                2,
            ),
            (
                "Confirmación de asistencia en la Agenda",
                "Recordad marcar en la pestaña Agenda si venís a los próximos 5 ensayos para poder organizar el trabajo por cuerdas con antelación. ¡Muchas gracias a todos!",
                1,
            ),
            (
                "Vestuario para el ensayo general y concierto",
                "Para el quinto ensayo (pasada general) traed por favor las partituras en carpeta negra para acostumbrarnos al formato de concierto. ¡Nos vemos el miércoles!",
                0,
            ),
        ]

        for m_idx, (subj, body, days_ago) in enumerate(demo_messages, start=1):
            msg_id = f"de00msg{m_idx:025d}"
            created = (now - timedelta(days=days_ago, hours=2)).isoformat()
            conn.execute(
                """
                INSERT INTO messages (id, group_id, sender_sub, scope, subject, body, created_at)
                VALUES (?, ?, ?, 'group', ?, ?, ?)
                """,
                (msg_id, GROUP_ID, DIRECTOR_SUB, subj, body, created),
            )
            for sub, *_ in DEMO_MEMBERS:
                read_at = created if (days_ago >= 2 or sub == DIRECTOR_SUB) else None
                conn.execute(
                    "INSERT INTO message_recipients (message_id, user_sub, read_at) VALUES (?, ?, ?)",
                    (msg_id, sub, read_at),
                )

        conn.commit()
        print(
            f"OK DEV DEMO SEED: group='Coral Armonía Demo' ({GROUP_ID}) | "
            f"members={len(DEMO_MEMBERS)} | works={len(DEMO_WORKS)} | files={total_files} | "
            f"rehearsals={len(rehearsal_plans)} | messages={len(demo_messages)}"
        )
        return 0
    finally:
        conn.close()


if __name__ == "__main__":
    raise SystemExit(main())
