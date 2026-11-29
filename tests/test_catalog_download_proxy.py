from __future__ import annotations

from dataclasses import replace

import pytest
from fastapi.testclient import TestClient

import app.main as main_module
from app.config import Settings
from app.main import create_app
from app.security import Principal


class _Upstream:
    def __init__(self, status_code=200, headers=None, chunks=(b"%PDF-1.7",)) -> None:
        self.status_code = status_code
        self.headers = headers or {}
        self._chunks = list(chunks)
        self.closed = False

    def iter_bytes(self):
        yield from self._chunks

    def read(self) -> bytes:
        return b"".join(self._chunks)

    def close(self) -> None:
        self.closed = True


class _Client:
    last_request = None
    upstream: _Upstream | None = None

    def __init__(self, *args, **kwargs) -> None:
        pass

    def build_request(self, method, url, headers=None):
        type(self).last_request = (method, url, dict(headers or {}))
        return type(self).last_request

    def send(self, request, stream=True):
        return type(self).upstream

    def close(self) -> None:
        pass


def _client(monkeypatch, upstream: _Upstream) -> TestClient:
    _Client.upstream = upstream
    _Client.last_request = None
    monkeypatch.setattr(main_module.httpx, "Client", _Client)
    settings = replace(
        Settings.load(),
        osap_api_base_url="https://osap.test",
        osap_timeout_seconds=5,
    )
    app = create_app(settings)
    route = next(
        item for item in app.routes
        if getattr(item, "path", None)
        == "/api/v1/catalog/representations/{representation_id}/download"
    )
    dependency = next(
        dep.call for dep in route.dependant.dependencies
        if dep.call.__name__ == "current_user"
    )
    app.dependency_overrides[dependency] = lambda: Principal("user-1", ("user",), True)
    return TestClient(app)


def test_descarga_binaria_reenvia_bearer_y_stream(monkeypatch) -> None:
    upstream = _Upstream(
        200,
        {
            "content-type": "application/pdf",
            "content-length": "8",
            "content-disposition": 'attachment; filename="obra.pdf"',
        },
        (b"%PDF-", b"1.7"),
    )
    client = _client(monkeypatch, upstream)
    response = client.get(
        "/api/v1/catalog/representations/rep-1/download",
        headers={"Authorization": "Bearer user-token"},
    )
    assert response.status_code == 200, response.text
    assert response.content == b"%PDF-1.7"
    assert response.headers["content-type"].startswith("application/pdf")
    assert _Client.last_request[0] == "GET"
    assert _Client.last_request[1].endswith("/api/v1/representations/rep-1/download")
    assert _Client.last_request[2]["Authorization"] == "Bearer user-token"


def test_descarga_propaga_range_y_206(monkeypatch) -> None:
    upstream = _Upstream(
        206,
        {
            "content-type": "audio/mpeg",
            "content-range": "bytes 10-19/100",
            "accept-ranges": "bytes",
            "content-length": "10",
        },
        (b"0123456789",),
    )
    client = _client(monkeypatch, upstream)
    response = client.get(
        "/api/v1/catalog/representations/rep-2/download",
        headers={"Authorization": "Bearer user-token", "Range": "bytes=10-19"},
    )
    assert response.status_code == 206
    assert response.content == b"0123456789"
    assert response.headers["content-range"] == "bytes 10-19/100"
    assert _Client.last_request[2]["Range"] == "bytes=10-19"


def test_rechaza_html_como_partitura(monkeypatch) -> None:
    upstream = _Upstream(200, {"content-type": "text/html"}, (b"<html>login</html>",))
    client = _client(monkeypatch, upstream)
    response = client.get(
        "/api/v1/catalog/representations/rep-3/download",
        headers={"Authorization": "Bearer user-token"},
    )
    assert response.status_code == 502


def test_propaga_404_de_osap(monkeypatch) -> None:
    upstream = _Upstream(404, {"content-type": "application/json"}, (b'{"detail":"missing"}',))
    client = _client(monkeypatch, upstream)
    response = client.get(
        "/api/v1/catalog/representations/rep-4/download",
        headers={"Authorization": "Bearer user-token"},
    )
    assert response.status_code == 404
    assert response.json()["detail"] == "missing"
