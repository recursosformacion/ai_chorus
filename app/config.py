"""Configuration for the independent Chorus service."""
from __future__ import annotations

import os
import tomllib
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import urlparse


@dataclass(frozen=True)
class Settings:
    auth_base_url: str = ""
    osap_api_base_url: str = ""
    editor_base_url: str = ""
    editor_origin: str = ""
    public_base_url: str = ""
    paypal_url: str = ""
    paypal_url_yearly: str = ""
    paypal_client_id: str = ""
    paypal_plan_monthly: str = ""
    paypal_plan_yearly: str = ""
    database_url: str = ""
    storage_root: str = "var/private"
    cors_origins: tuple[str, ...] = ()
    max_upload_bytes: int = 50 * 1024 * 1024
    source_token_ttl_seconds: int = 300
    oidc_issuer: str = ""
    oidc_authorize_url: str = ""
    oidc_token_url: str = ""
    oidc_client_id: str = ""
    oidc_client_secret: str = ""
    oidc_redirect_uri: str = ""
    oidc_scope: str = "openid profile email"
    auth_timeout_seconds: float = 15.0
    osap_timeout_seconds: float = 45.0
    secure_cookies: bool = True
    # Credenciales M2M de servicio para osap-auth (contrato /auth/m2m/users).
    auth_m2m_client_id: str = ""
    auth_m2m_client_secret: str = ""
    auth_m2m_scope: str = "auth:read_public_names"
    auth_m2m_audience: str = "osap-auth"
    google_drive_api_key: str = ""

    @classmethod
    def load(cls, path: str | Path | None = None) -> "Settings":
        config_path = Path(path or os.getenv("CHORUS_CONFIG", "osap.toml"))
        data = tomllib.loads(config_path.read_text("utf-8")) if config_path.exists() else {}
        auth = data.get("auth", {})
        osap = data.get("osap", {})
        editor = data.get("editor", {})
        storage = data.get("storage", {})
        app = data.get("app", {})
        payments = data.get("payments", {})
        google = data.get("google", {})

        def value(env: str, section: dict, key: str, default: str = "") -> str:
            return os.getenv(env, str(section.get(key, default))).strip()

        auth_base = value("CHORUS_AUTH_BASE_URL", auth, "base_url").rstrip("/")
        public_base = value("CHORUS_PUBLIC_BASE_URL", app, "public_base_url").rstrip("/")
        oidc_issuer = value("CHORUS_OIDC_ISSUER", auth, "oidc_issuer", auth_base).rstrip("/")
        oidc_redirect = value(
            "CHORUS_OIDC_REDIRECT_URI", auth, "oidc_redirect_uri",
            f"{public_base}/api/v1/auth/oidc/callback" if public_base else "",
        )
        editor_url = value("CHORUS_EDITOR_BASE_URL", editor, "base_url").rstrip("/")
        editor_origin = value("CHORUS_EDITOR_ORIGIN", editor, "origin").rstrip("/")
        if not editor_origin and editor_url:
            parsed = urlparse(editor_url)
            editor_origin = f"{parsed.scheme}://{parsed.netloc}" if parsed.scheme and parsed.netloc else ""
        cors_env = os.getenv("CHORUS_CORS_ORIGINS")
        if cors_env is not None:
            cors = tuple(x.strip().rstrip("/") for x in cors_env.split(",") if x.strip())
        else:
            raw_origins = app.get("cors_origins", [])
            cors = tuple(str(x).rstrip("/") for x in raw_origins) if isinstance(raw_origins, list) else ()
        return cls(
            auth_base_url=auth_base,
            osap_api_base_url=value("CHORUS_OSAP_API_BASE_URL", osap, "api_base_url").rstrip("/"),
            editor_base_url=editor_url,
            editor_origin=editor_origin,
            public_base_url=public_base,
            paypal_url=value("CHORUS_PAYPAL_URL", payments, "paypal_url"),
            paypal_url_yearly=value("CHORUS_PAYPAL_URL_YEARLY", payments, "paypal_url_yearly"),
            paypal_client_id=value("CHORUS_PAYPAL_CLIENT_ID", payments, "paypal_client_id"),
            paypal_plan_monthly=value("CHORUS_PAYPAL_PLAN_MONTHLY", payments, "paypal_plan_monthly"),
            paypal_plan_yearly=value("CHORUS_PAYPAL_PLAN_YEARLY", payments, "paypal_plan_yearly"),
            oidc_issuer=oidc_issuer,
            oidc_authorize_url=value("CHORUS_OIDC_AUTHORIZE_URL", auth, "oidc_authorize_url"),
            oidc_token_url=value("CHORUS_OIDC_TOKEN_URL", auth, "oidc_token_url"),
            oidc_client_id=value("CHORUS_OIDC_CLIENT_ID", auth, "oidc_client_id"),
            oidc_client_secret=value("CHORUS_OIDC_CLIENT_SECRET", auth, "oidc_client_secret"),
            oidc_redirect_uri=oidc_redirect,
            oidc_scope=value("CHORUS_OIDC_SCOPE", auth, "oidc_scope", "openid profile email"),
            database_url=value("CHORUS_DATABASE_URL", storage, "database_url"),
            storage_root=value("CHORUS_STORAGE_ROOT", storage, "root", "var/private"),
            cors_origins=cors,
            max_upload_bytes=int(value("CHORUS_MAX_UPLOAD_BYTES", storage, "max_upload_bytes", str(50 * 1024 * 1024))),
            source_token_ttl_seconds=int(value("CHORUS_SOURCE_TOKEN_TTL", editor, "source_token_ttl_seconds", "300")),
            auth_timeout_seconds=float(value("CHORUS_AUTH_TIMEOUT", auth, "timeout_seconds", "15")),
            osap_timeout_seconds=float(value("CHORUS_OSAP_TIMEOUT", osap, "timeout_seconds", "45")),
            secure_cookies=value("CHORUS_SECURE_COOKIES", app, "secure_cookies", "true").lower() not in {"0", "false", "no"},
            auth_m2m_client_id=value("CHORUS_AUTH_M2M_CLIENT_ID", auth, "m2m_client_id"),
            auth_m2m_client_secret=value("CHORUS_AUTH_M2M_CLIENT_SECRET", auth, "m2m_client_secret"),
            auth_m2m_scope=value("CHORUS_AUTH_M2M_SCOPE", auth, "m2m_scope", "auth:read_public_names"),
            auth_m2m_audience=value("CHORUS_AUTH_M2M_AUDIENCE", auth, "m2m_audience", "osap-auth"),
            google_drive_api_key=value("CHORUS_GOOGLE_DRIVE_API_KEY", google, "drive_api_key"),
        )

    def oidc_configured(self) -> bool:
        return bool(self.oidc_issuer and self.oidc_client_id and self.oidc_redirect_uri)

    def auth_m2m_configured(self) -> bool:
        """True si hay credenciales de servicio para el contrato M2M de Auth."""
        return bool(
            self.auth_base_url
            and self.auth_m2m_client_id
            and self.auth_m2m_client_secret
        )

    def validate_auth(self) -> None:
        missing = [name for name, val in (("auth.base_url", self.auth_base_url),) if not val]
        if missing:
            raise RuntimeError("Chorus authentication is not configured: " + ", ".join(missing))

    def validate_database(self) -> None:
        if not self.database_url:
            raise RuntimeError(
                "Chorus database is not configured: CHORUS_DATABASE_URL must be set "
                "(e.g., mysql+pymysql://user:pass@host:3306/dbname)"
            )



