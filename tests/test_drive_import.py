"""Tests unitarios de validación de enlaces Google Drive y clasificación por convención de nombres."""
from __future__ import annotations

import pytest

from app.drive_import import (
    DriveImportError,
    classify_prep_filename,
    extract_drive_folder_id,
    extract_drive_ids,
    parse_folder_title_composer,
)


def test_extract_drive_folder_id_valid_variants() -> None:
    fid = "1AbCdEfGhIjKlMnOpQrStUvWxYz_01234"
    assert extract_drive_folder_id(f"https://drive.google.com/drive/folders/{fid}") == fid
    assert extract_drive_folder_id(f"https://drive.google.com/drive/u/0/folders/{fid}?usp=sharing") == fid
    assert extract_drive_folder_id(f"https://drive.google.com/open?id={fid}") == fid
    assert extract_drive_folder_id(fid) == fid


def test_extract_drive_folder_id_rejects_non_drive_urls() -> None:
    for bad in (
        "",
        "http://127.0.0.1:8000/secret",
        "https://evil.example.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz",
        "https://drive.google.com/drive/my-drive",
    ):
        with pytest.raises(DriveImportError):
            extract_drive_folder_id(bad)


def test_parse_folder_title_composer() -> None:
    assert parse_folder_title_composer("Ave Verum Corpus - W. A. Mozart") == (
        "Ave Verum Corpus",
        "W. A. Mozart",
    )
    assert parse_folder_title_composer("Locus_Iste") == ("Locus Iste", None)


def test_classify_prep_filename_convention() -> None:
    sections = ["Soprano", "Contralto", "Tenor", "Bajo", "Piano"]

    assert classify_prep_filename("ave_verum_partitura.pdf", sections) == ("score", "Todo")
    assert classify_prep_filename("ave_verum_partitura_soprano.pdf", sections) == ("part", "Soprano")
    assert classify_prep_filename("ave_verum_partitura_piano.pdf", sections) == ("part", "Piano")
    assert classify_prep_filename("ave_verum_audio.mp3", sections) == ("audio", "Todo")
    assert classify_prep_filename("ave_verum_audio_2.mp3", sections) == ("audio", "Todo")
    assert classify_prep_filename("ave_verum_audio_contralto.wav", sections) == ("audio", "Contralto")
    assert classify_prep_filename("ave_verum_audio_bajo.mp3", sections) == ("audio", "Bajo")
    assert classify_prep_filename("ave_verum_letra.pdf", sections) == ("lyrics", "Todo")
    assert classify_prep_filename("ave_verum_midi_tenor.mid", sections) == ("midi", "Tenor")
    assert classify_prep_filename("al_vent_baix.mp4", sections) == ("video", "Bajo")


def test_extract_drive_ids_supports_individual_files_and_multiple_lines() -> None:
    f1 = "1FileScorePdfExampleId_12345"
    f2 = "1FileAudioSopranoId_67890"
    raw = (
        f"https://drive.google.com/file/d/{f1}/view?usp=sharing\n"
        f"https://drive.google.com/file/d/{f2}/view\n"
    )
    assert extract_drive_ids(raw) == [f1, f2]
