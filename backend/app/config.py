"""Application configuration for RaahAI backend."""

import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent


def _default_sqlite_path() -> str:
    # Vercel serverless filesystem (/var/task) is read-only except /tmp
    if os.environ.get("VERCEL"):
        return "/tmp/raah_ai.db"
    return str(BASE_DIR / "raah_ai.db")


class Settings(BaseSettings):
    """Settings loaded from environment variables and .env file."""

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    app_env: str = "development"
    host: str = "0.0.0.0"
    port: int = 8000
    cors_origins: str = (
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:5174,http://127.0.0.1:5174,"
        "http://localhost:5175,http://127.0.0.1:5175"
    )
    cors_origin_regex: str = r"https://.*\.vercel\.app"
    max_image_size_mb: int = 10
    sqlite_db_path: str = _default_sqlite_path()

    # Optional persistent cloud database settings for serverless deployment
    database_url: str = ""
    upstash_redis_rest_url: str = ""
    upstash_redis_rest_token: str = ""

    # Optional external exchange rate API override (defaults to free open.er-api.com)
    exchange_rate_api_url: str = "https://open.er-api.com/v6/latest"
    exchange_rate_api_key: str = ""

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def max_image_size_bytes(self) -> int:
        return self.max_image_size_mb * 1024 * 1024

    @property
    def is_gemini_configured(self) -> bool:
        key = (self.gemini_api_key or "").strip()
        return bool(key) and key.lower() not in {"your_api_key_here", "placeholder"}

    @property
    def storage_backend(self) -> str:
        if self.upstash_redis_rest_url.strip() and self.upstash_redis_rest_token.strip():
            return "upstash_redis"
        if self.database_url.strip().startswith(("postgres://", "postgresql://")):
            return "postgresql"
        if os.environ.get("VERCEL"):
            return "sqlite_ephemeral_tmp"
        return "sqlite_local"


settings = Settings()
