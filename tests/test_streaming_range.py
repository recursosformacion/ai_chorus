from __future__ import annotations

import pytest

from app.main import _iter_file_range, _parse_byte_range


def test_parse_byte_range_completo_y_abierto() -> None:
    assert _parse_byte_range("", 100) is None
    assert _parse_byte_range("bytes=0-9", 100) == (0, 9)
    assert _parse_byte_range("bytes=90-", 100) == (90, 99)
    assert _parse_byte_range("bytes=-10", 100) == (90, 99)
    assert _parse_byte_range("bytes=95-500", 100) == (95, 99)


@pytest.mark.parametrize(
    "value",
    ["bytes=100-", "bytes=9-2", "bytes=-0", "bytes=a-b", "items=0-1", "bytes="],
)
def test_parse_byte_range_invalido(value: str) -> None:
    with pytest.raises(ValueError):
        _parse_byte_range(value, 100)


def test_iter_file_range_solo_lee_el_tramo(tmp_path) -> None:
    path = tmp_path / "piece.bin"
    path.write_bytes(b"0123456789")
    assert b"".join(_iter_file_range(path, 3, 4, chunk_size=2)) == b"3456"
