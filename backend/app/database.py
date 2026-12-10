"""Persistence layer supporting Upstash Redis REST, PostgreSQL (pg8000), and SQLite."""

import json
import logging
import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator
from urllib.parse import urlparse

import httpx
import pg8000.native

from app.config import settings

logger = logging.getLogger(__name__)

DEFAULT_PREFS: dict[str, Any] = {
    "language": "en",
    "pakistani_context": True,
    "auto_speak": True,
    "speech_rate": 1.0,
    "high_contrast": False,
    "large_text": False,
    "save_history": False,
}


def _db_path() -> str:
    path_str = settings.sqlite_db_path
    if os.environ.get("VERCEL") and not path_str.startswith("/tmp"):
        path_str = "/tmp/raah_ai.db"
    path = Path(path_str)
    path.parent.mkdir(parents=True, exist_ok=True)
    return str(path)


@contextmanager
def get_sqlite_db() -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(_db_path())
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


# ---- Upstash Redis REST helpers ----
def _upstash_cmd(command: list[Any]) -> Any:
    url = settings.upstash_redis_rest_url.rstrip("/")
    token = settings.upstash_redis_rest_token
    with httpx.Client(timeout=8.0) as client:
        res = client.post(
            url,
            headers={"Authorization": f"Bearer {token}"},
            json=command,
        )
        res.raise_for_status()
        return res.json().get("result")


# ---- PostgreSQL (pg8000 pure-Python) helpers ----
def _pg_conn() -> pg8000.native.Connection:
    parsed = urlparse(settings.database_url)
    use_ssl = "sslmode=disable" not in (parsed.query or "")
    return pg8000.native.Connection(
        user=parsed.username or "postgres",
        password=parsed.password or "",
        host=parsed.hostname or "localhost",
        port=parsed.port or 5432,
        database=(parsed.path or "/postgres").lstrip("/"),
        ssl_context=True if use_ssl else None,
    )


def init_db() -> None:
    """Initialize configured storage backend without overwriting existing user data."""
    backend = settings.storage_backend
    try:
        if backend == "upstash_redis":
            existing = _upstash_cmd(["GET", "raahai:preferences"])
            if not existing:
                _upstash_cmd(["SET", "raahai:preferences", json.dumps(DEFAULT_PREFS)])
            return

        if backend == "postgresql":
            conn = _pg_conn()
            try:
                conn.run(
                    """
                    CREATE TABLE IF NOT EXISTS user_preferences (
                        id INTEGER PRIMARY KEY,
                        language TEXT NOT NULL DEFAULT 'en',
                        pakistani_context BOOLEAN NOT NULL DEFAULT TRUE,
                        auto_speak BOOLEAN NOT NULL DEFAULT TRUE,
                        speech_rate DOUBLE PRECISION NOT NULL DEFAULT 1.0,
                        high_contrast BOOLEAN NOT NULL DEFAULT FALSE,
                        large_text BOOLEAN NOT NULL DEFAULT FALSE,
                        save_history BOOLEAN NOT NULL DEFAULT FALSE,
                        updated_at TEXT NOT NULL
                    )
                    """
                )
                conn.run(
                    """
                    CREATE TABLE IF NOT EXISTS activity_history (
                        id SERIAL PRIMARY KEY,
                        mode TEXT NOT NULL,
                        language TEXT NOT NULL,
                        query TEXT,
                        summary TEXT NOT NULL,
                        created_at TEXT NOT NULL
                    )
                    """
                )
                now = datetime.now(timezone.utc).isoformat()
                conn.run(
                    """
                    INSERT INTO user_preferences (
                        id, language, pakistani_context, auto_speak,
                        speech_rate, high_contrast, large_text, save_history, updated_at
                    ) VALUES (1, 'en', TRUE, TRUE, 1.0, FALSE, FALSE, FALSE, :now)
                    ON CONFLICT (id) DO NOTHING
                    """,
                    now=now,
                )
            finally:
                conn.close()
            return
    except Exception as exc:
        logger.warning("Remote DB init fallback to local/ephemeral SQLite: %s", exc)

    with get_sqlite_db() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS user_preferences (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                language TEXT NOT NULL DEFAULT 'en',
                pakistani_context INTEGER NOT NULL DEFAULT 1,
                auto_speak INTEGER NOT NULL DEFAULT 1,
                speech_rate REAL NOT NULL DEFAULT 1.0,
                high_contrast INTEGER NOT NULL DEFAULT 0,
                large_text INTEGER NOT NULL DEFAULT 0,
                save_history INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS activity_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                mode TEXT NOT NULL,
                language TEXT NOT NULL,
                query TEXT,
                summary TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        now = datetime.now(timezone.utc).isoformat()
        conn.execute(
            """
            INSERT OR IGNORE INTO user_preferences (
                id, language, pakistani_context, auto_speak,
                speech_rate, high_contrast, large_text, save_history, updated_at
            ) VALUES (1, 'en', 1, 1, 1.0, 0, 0, 0, ?)
            """,
            (now,),
        )


def get_preferences() -> dict[str, Any]:
    backend = settings.storage_backend
    try:
        if backend == "upstash_redis":
            raw = _upstash_cmd(["GET", "raahai:preferences"])
            if raw:
                return {**DEFAULT_PREFS, **json.loads(raw)}
            return dict(DEFAULT_PREFS)

        if backend == "postgresql":
            conn = _pg_conn()
            try:
                rows = conn.run(
                    "SELECT language, pakistani_context, auto_speak, speech_rate, high_contrast, large_text, save_history FROM user_preferences WHERE id = 1"
                )
                if rows:
                    r = rows[0]
                    return {
                        "language": r[0],
                        "pakistani_context": bool(r[1]),
                        "auto_speak": bool(r[2]),
                        "speech_rate": float(r[3]),
                        "high_contrast": bool(r[4]),
                        "large_text": bool(r[5]),
                        "save_history": bool(r[6]),
                    }
            finally:
                conn.close()
    except Exception as exc:
        logger.warning("Remote get_preferences failed, using SQLite: %s", exc)

    with get_sqlite_db() as conn:
        row = conn.execute("SELECT * FROM user_preferences WHERE id = 1").fetchone()
        if not row:
            init_db()
            row = conn.execute("SELECT * FROM user_preferences WHERE id = 1").fetchone()
        return {
            "language": row["language"],
            "pakistani_context": bool(row["pakistani_context"]),
            "auto_speak": bool(row["auto_speak"]),
            "speech_rate": float(row["speech_rate"]),
            "high_contrast": bool(row["high_contrast"]),
            "large_text": bool(row["large_text"]),
            "save_history": bool(row["save_history"]),
        }


def update_preferences(data: dict[str, Any]) -> dict[str, Any]:
    backend = settings.storage_backend
    now = datetime.now(timezone.utc).isoformat()
    try:
        if backend == "upstash_redis":
            _upstash_cmd(["SET", "raahai:preferences", json.dumps(data)])
            return get_preferences()

        if backend == "postgresql":
            conn = _pg_conn()
            try:
                conn.run(
                    """
                    UPDATE user_preferences
                    SET language = :language,
                        pakistani_context = :pakistani_context,
                        auto_speak = :auto_speak,
                        speech_rate = :speech_rate,
                        high_contrast = :high_contrast,
                        large_text = :large_text,
                        save_history = :save_history,
                        updated_at = :updated_at
                    WHERE id = 1
                    """,
                    language=data["language"],
                    pakistani_context=bool(data["pakistani_context"]),
                    auto_speak=bool(data["auto_speak"]),
                    speech_rate=float(data["speech_rate"]),
                    high_contrast=bool(data["high_contrast"]),
                    large_text=bool(data["large_text"]),
                    save_history=bool(data["save_history"]),
                    updated_at=now,
                )
            finally:
                conn.close()
            return get_preferences()
    except Exception as exc:
        logger.warning("Remote update_preferences failed, using SQLite: %s", exc)

    with get_sqlite_db() as conn:
        conn.execute(
            """
            UPDATE user_preferences
            SET language = ?,
                pakistani_context = ?,
                auto_speak = ?,
                speech_rate = ?,
                high_contrast = ?,
                large_text = ?,
                save_history = ?,
                updated_at = ?
            WHERE id = 1
            """,
            (
                data["language"],
                int(data["pakistani_context"]),
                int(data["auto_speak"]),
                float(data["speech_rate"]),
                int(data["high_contrast"]),
                int(data["large_text"]),
                int(data["save_history"]),
                now,
            ),
        )
    return get_preferences()


def add_history_if_enabled(mode: str, language: str, summary: str, query: str | None = None) -> None:
    """Save text summary only when user explicitly opted in. Never stores images."""
    prefs = get_preferences()
    if not prefs["save_history"]:
        return
    now = datetime.now(timezone.utc).isoformat()
    backend = settings.storage_backend
    try:
        if backend == "upstash_redis":
            entry = {
                "id": int(datetime.now(timezone.utc).timestamp() * 1000),
                "mode": mode,
                "language": language,
                "query": query,
                "summary": summary[:1500],
                "created_at": now,
            }
            _upstash_cmd(["LPUSH", "raahai:history", json.dumps(entry)])
            _upstash_cmd(["LTRIM", "raahai:history", 0, 49])
            return

        if backend == "postgresql":
            conn = _pg_conn()
            try:
                conn.run(
                    """
                    INSERT INTO activity_history (mode, language, query, summary, created_at)
                    VALUES (:mode, :language, :query, :summary, :created_at)
                    """,
                    mode=mode,
                    language=language,
                    query=query,
                    summary=summary[:1500],
                    created_at=now,
                )
            finally:
                conn.close()
            return
    except Exception as exc:
        logger.warning("Remote add_history failed, using SQLite: %s", exc)

    with get_sqlite_db() as conn:
        conn.execute(
            """
            INSERT INTO activity_history (mode, language, query, summary, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (mode, language, query, summary[:1500], now),
        )


def list_history(limit: int = 20) -> list[dict[str, Any]]:
    backend = settings.storage_backend
    try:
        if backend == "upstash_redis":
            items = _upstash_cmd(["LRANGE", "raahai:history", 0, limit - 1]) or []
            return [json.loads(item) for item in items]

        if backend == "postgresql":
            conn = _pg_conn()
            try:
                rows = conn.run(
                    """
                    SELECT id, mode, language, query, summary, created_at
                    FROM activity_history
                    ORDER BY id DESC
                    LIMIT :lim
                    """,
                    lim=limit,
                )
                return [
                    {
                        "id": r[0],
                        "mode": r[1],
                        "language": r[2],
                        "query": r[3],
                        "summary": r[4],
                        "created_at": r[5],
                    }
                    for r in rows
                ]
            finally:
                conn.close()
    except Exception as exc:
        logger.warning("Remote list_history failed, using SQLite: %s", exc)

    with get_sqlite_db() as conn:
        rows = conn.execute(
            """
            SELECT id, mode, language, query, summary, created_at
            FROM activity_history
            ORDER BY id DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
        return [dict(r) for r in rows]


def clear_history() -> int:
    backend = settings.storage_backend
    try:
        if backend == "upstash_redis":
            count = _upstash_cmd(["LLEN", "raahai:history"]) or 0
            _upstash_cmd(["DEL", "raahai:history"])
            return int(count)

        if backend == "postgresql":
            conn = _pg_conn()
            try:
                rows = conn.run("SELECT COUNT(*) FROM activity_history")
                count = int(rows[0][0]) if rows else 0
                conn.run("DELETE FROM activity_history")
                return count
            finally:
                conn.close()
    except Exception as exc:
        logger.warning("Remote clear_history failed, using SQLite: %s", exc)

    with get_sqlite_db() as conn:
        cur = conn.execute("DELETE FROM activity_history")
        return cur.rowcount
