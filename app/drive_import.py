"""Importación de carpetas compartidas de Google Drive para Obras en preparación.

Usa la API pública de Google Drive v3 (solo lectura con `CHORUS_GOOGLE_DRIVE_API_KEY`,
sin OAuth restringido) sobre carpetas compartidas con «Cualquier persona con el enlace».
"""
from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from typing import Any
from urllib.parse import parse_qs, urlparse

import httpx

DRIVE_API_BASE = "https://www.googleapis.com/drive/v3/files"
_FOLDER_ID_RE = re.compile(r"^[A-Za-z0-9_-]{10,120}$")
_DRIVE_FOLDER_PATH_RE = re.compile(r"/(?:folders|file/d)/([A-Za-z0-9_-]{10,120})")

ALLOWED_EXTENSIONS: frozenset[str] = frozenset(
    {
        "pdf", "mxl", "musicxml", "xml",
        "mid", "midi",
        "mp3", "wav", "ogg", "flac", "m4a",
        "mp4", "mov", "webm", "mkv",
    }
)

_VOICE_ALIASES: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"^sop(rano)?s?\b|\bsop(rano)?s?$"), "Soprano"),
    (re.compile(r"^mezzo(soprano)?\b|\bmezzo$"), "Mezzosoprano"),
    (re.compile(r"^(contr)?alt[oa]?s?\b|\balt[oa]?s?$"), "Contralto"),
    (re.compile(r"^ten(or(es)?)?\b|\bten(or(es)?)?$"), "Tenor"),
    (re.compile(r"^bar[ií]ton[oa]?\b|\bbaritono$"), "Barítono"),
    (re.compile(r"^(bajo|baix(os)?|bass)\b|\b(bajo|baix|bass)$"), "Bajo"),
    (re.compile(r"^piano\b|\bpiano$"), "Piano"),
    (re.compile(r"^(organo|orgue|organ)\b"), "Órgano"),
    (re.compile(r"^viol[ií]n\s*2\b|^violin\s*ii\b"), "Violín II"),
    (re.compile(r"^viol[ií]n(\s*1|\s*i)?\b"), "Violín I"),
    (re.compile(r"^viola\b"), "Viola"),
    (re.compile(r"^(violonchelo|violoncello|cello)\b"), "Violonchelo"),
    (re.compile(r"^(contrabajo|contrabaix|double\s*bass)\b"), "Contrabajo"),
    (re.compile(r"^flauta\b|^flute\b"), "Flauta"),
    (re.compile(r"^oboe\b"), "Oboe"),
    (re.compile(r"^clarinete?\b"), "Clarinete"),
    (re.compile(r"^fagot\b|^bassoon\b"), "Fagot"),
    (re.compile(r"^saxo(fon|fono)?\b"), "Saxofón"),
    (re.compile(r"^trompa\b|^horn\b"), "Trompa"),
    (re.compile(r"^trompeta\b|^trumpet\b"), "Trompeta"),
    (re.compile(r"^tromb[oó]n\b"), "Trombón"),
    (re.compile(r"^tuba\b"), "Tuba"),
    (re.compile(r"^(percusion|percussio|timbales)\b"), "Percusión"),
    (re.compile(r"^guitarra\b|^guitar\b"), "Guitarra"),
]


class DriveImportError(Exception):
    """Error controlado durante la validación o descarga desde Google Drive."""

    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message


@dataclass
class DriveDownloadedFile:
    drive_id: str
    name: str
    mime_type: str
    data: bytes
    purpose: str
    part_label: str


def _norm(text: str) -> str:
    decomposed = unicodedata.normalize("NFKD", (text or "").strip())
    stripped = "".join(ch for ch in decomposed if unicodedata.category(ch) != "Mn")
    return re.sub(r"\s+", " ", stripped.lower()).strip()


def extract_drive_folder_id(url_or_id: str) -> str:
    """Extrae y valida el ID de carpeta o archivo de Google Drive (bloquea URLs arbitrarias)."""
    raw = (url_or_id or "").strip()
    if not raw:
        raise DriveImportError(400, "Indica al menos un enlace de carpeta o archivo de Google Drive.")
    if _FOLDER_ID_RE.fullmatch(raw):
        return raw
    parsed = urlparse(raw)
    if parsed.scheme not in ("http", "https") or parsed.hostname not in (
        "drive.google.com", "www.drive.google.com"
    ):
        raise DriveImportError(
            400,
            "El enlace debe ser de Google Drive (carpeta o archivo de drive.google.com).",
        )
    m = _DRIVE_FOLDER_PATH_RE.search(parsed.path or "")
    if m:
        return m.group(1)
    qs = parse_qs(parsed.query or "")
    for candidate in qs.get("id", []):
        if _FOLDER_ID_RE.fullmatch(candidate):
            return candidate
    raise DriveImportError(400, "No se pudo identificar el ID de carpeta o archivo en el enlace de Google Drive.")


def extract_drive_ids(raw_input: str) -> list[str]:
    """Extrae uno o varios IDs de carpetas/archivos de Drive (uno por línea o separados por espacios)."""
    tokens = [tok.strip() for tok in re.split(r"[\r\n]+", raw_input or "") if tok.strip()]
    if not tokens:
        raise DriveImportError(400, "Indica al menos un enlace de carpeta o archivo de Google Drive.")
    ids: list[str] = []
    for tok in tokens:
        did = extract_drive_folder_id(tok)
        if did not in ids:
            ids.append(did)
    return ids


def parse_folder_title_composer(folder_name: str) -> tuple[str, str | None]:
    """Deriva `(title, composer)` desde el nombre de la carpeta (p. ej. `Ave Verum - Mozart`)."""
    clean = re.sub(r"_+", " ", (folder_name or "").strip()).strip()
    if not clean:
        return "Obra importada de Drive", None
    parts = re.split(r"\s+[-–—]\s+", clean)
    if len(parts) >= 2 and parts[0].strip():
        return parts[0].strip()[:500], " - ".join(p.strip() for p in parts[1:] if p.strip())[:500] or None
    return clean[:500], None


def _detect_ext_purpose(filename: str) -> str:
    ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""
    if ext in ("pdf", "mxl", "musicxml", "xml"):
        return "score"
    if ext in ("mid", "midi"):
        return "midi"
    if ext in ("mp3", "wav", "ogg", "flac", "m4a"):
        return "audio"
    if ext in ("mp4", "mov", "webm", "mkv"):
        return "video"
    return "other"


def _match_voice_or_instrument(raw_token: str, group_sections: list[str]) -> str | None:
    norm = _norm(raw_token)
    if not norm or norm.isdigit():
        return None
    if norm in ("todo", "todos", "todas", "tutti", "general", "completa", "completo", "coro", "all"):
        return "Todo"
    for sec in group_sections:
        sn = _norm(sec)
        if sn and (norm == sn or sn in norm or norm in sn):
            return sec
    for rx, label in _VOICE_ALIASES:
        if rx.search(norm):
            for sec in group_sections:
                if _norm(sec) == _norm(label):
                    return sec
            return label
    return None


def classify_prep_filename(
    filename: str, group_sections: list[str] | None = None
) -> tuple[str, str]:
    """Clasifica `(purpose, part_label)` según la convención acordada de nombres."""
    sections = [s for s in (group_sections or []) if s]
    ext_purpose = _detect_ext_purpose(filename)
    stem = filename.rsplit(".", 1)[0] if "." in filename else filename
    norm_stem = re.sub(r"[\s\-]+", "_", _norm(stem))

    purpose = ext_purpose
    part_label: str | None = None

    m = re.search(
        r"(?:^|_)(partitura|score|audio|voz|midi|video|letra|lyrics)(?:_(.+))?$",
        norm_stem,
    )
    if m:
        kind = m.group(1)
        suffix = (m.group(2) or "").strip("_")
        if kind in ("letra", "lyrics"):
            return "lyrics", "Todo"
        if kind in ("partitura", "score"):
            matched = _match_voice_or_instrument(suffix.replace("_", " "), sections) if suffix else None
            if matched and matched != "Todo":
                return "part", matched
            if suffix and not suffix.isdigit() and suffix not in ("tutti", "general", "completa", "completo", "coro"):
                return "part", suffix.replace("_", " ").title()
            return "score", "Todo"
        if kind in ("audio", "voz"):
            purpose = "video" if ext_purpose == "video" else "audio"
            matched = _match_voice_or_instrument(suffix.replace("_", " "), sections) if suffix else None
            if matched:
                return purpose, matched
            if suffix and not suffix.isdigit():
                return purpose, suffix.replace("_", " ").title()
            return purpose, "Todo"
        if kind == "midi":
            matched = _match_voice_or_instrument(suffix.replace("_", " "), sections) if suffix else None
            return "midi", matched or "Todo"
        if kind == "video":
            matched = _match_voice_or_instrument(suffix.replace("_", " "), sections) if suffix else None
            return "video", matched or "Todo"

    tokens = [t for t in norm_stem.split("_") if t]
    for tok in reversed(tokens):
        matched = _match_voice_or_instrument(tok, sections)
        if matched:
            part_label = matched
            break
    if part_label and part_label != "Todo" and purpose == "score":
        purpose = "part"
    return purpose, part_label or "Todo"


def fetch_drive_folder_files(
    folder_id_or_ids: str | list[str],
    api_key: str,
    *,
    group_sections: list[str] | None = None,
    max_bytes: int = 50 * 1024 * 1024,
    max_files: int = 30,
) -> tuple[str, list[DriveDownloadedFile], list[str]]:
    """Lista y descarga archivos compatibles desde una carpeta o uno/varios archivos públicos de Google Drive."""
    if not api_key:
        raise DriveImportError(
            503,
            "La importación desde Google Drive aún no está activada en el servidor "
            "(falta configurar CHORUS_GOOGLE_DRIVE_API_KEY).",
        )

    ids = [folder_id_or_ids] if isinstance(folder_id_or_ids, str) else list(folder_id_or_ids)
    downloaded: list[DriveDownloadedFile] = []
    skipped: list[str] = []
    inferred_root_name = ""

    def _download_entry(client: httpx.Client, entry: dict[str, Any]) -> None:
        if len(downloaded) >= max_files:
            skipped.append(f"{entry.get('name', '?')} (límite de {max_files} archivos)")
            return
        name = str(entry.get("name") or "").strip()
        mime = str(entry.get("mimeType") or "")
        if not name or name.startswith(".") or mime.startswith("application/vnd.google-apps."):
            return
        ext = name.lower().rsplit(".", 1)[-1] if "." in name else ""
        if ext not in ALLOWED_EXTENSIONS:
            skipped.append(f"{name} (formato no admitido)")
            return
        declared_size = int(entry.get("size") or 0)
        if declared_size > max_bytes:
            skipped.append(f"{name} (supera el máximo de {max_bytes // (1024 * 1024)} MB)")
            return
        dl_resp = client.get(
            f"{DRIVE_API_BASE}/{entry['id']}",
            params={"alt": "media", "key": api_key, "supportsAllDrives": "true"},
        )
        if dl_resp.status_code != 200:
            skipped.append(f"{name} (error al descargar: HTTP {dl_resp.status_code})")
            return
        raw = dl_resp.content
        if len(raw) > max_bytes:
            skipped.append(f"{name} (supera el tamaño máximo)")
            return
        purpose, part_label = classify_prep_filename(name, group_sections)
        downloaded.append(
            DriveDownloadedFile(
                drive_id=str(entry["id"]),
                name=name,
                mime_type=mime,
                data=raw,
                purpose=purpose,
                part_label=part_label,
            )
        )

    with httpx.Client(timeout=30.0, follow_redirects=True) as client:
        for item_id in ids:
            meta_resp = client.get(
                f"{DRIVE_API_BASE}/{item_id}",
                params={"fields": "id,name,mimeType,size", "key": api_key, "supportsAllDrives": "true"},
            )
            if meta_resp.status_code in (403, 404):
                raise DriveImportError(
                    400,
                    "No se puede acceder al enlace de Google Drive. "
                    "Comprueba que esté compartido como «Cualquier persona con el enlace».",
                )
            if meta_resp.status_code != 200:
                raise DriveImportError(502, f"Google Drive devolvió HTTP {meta_resp.status_code}.")
            meta = meta_resp.json()
            mime_type = str(meta.get("mimeType") or "")
            if mime_type == "application/vnd.google-apps.folder":
                if not inferred_root_name:
                    inferred_root_name = str(meta.get("name") or "")
                list_resp = client.get(
                    DRIVE_API_BASE,
                    params={
                        "q": f"'{item_id}' in parents and trashed = false",
                        "fields": "files(id,name,mimeType,size)",
                        "pageSize": min(100, max_files * 2),
                        "orderBy": "name",
                        "key": api_key,
                        "supportsAllDrives": "true",
                        "includeItemsFromAllDrives": "true",
                    },
                )
                if list_resp.status_code != 200:
                    raise DriveImportError(502, f"No se pudo listar la carpeta en Google Drive (HTTP {list_resp.status_code}).")
                for entry in list_resp.json().get("files") or []:
                    _download_entry(client, entry)
            else:
                if not inferred_root_name:
                    fname = str(meta.get("name") or "")
                    inferred_root_name = fname.rsplit(".", 1)[0] if "." in fname else fname
                _download_entry(client, meta)

    if not downloaded:
        raise DriveImportError(
            400,
            "No se encontró ningún archivo compatible (PDF, MP3, WAV, MIDI, MP4…) en los enlaces de Google Drive.",
        )
    return inferred_root_name or "Obra desde Drive", downloaded, skipped
