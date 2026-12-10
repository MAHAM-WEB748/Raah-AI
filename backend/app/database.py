"""SQLite persistence for user accessibility preferences and optional text-only history."""

import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator

from app.config import settings


def _db_path() -> str:
    path = Path(settings.sqlite_db_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    return str(path)


@contextmanager
def get_db() -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(_db_path())
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    """Create tables and seed default accessibility preferences."""
    with get_db() as conn:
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


def get_preferences() -> dict:
    with get_db() as conn:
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


def update_preferences(data: dict) -> dict:
    now = datetime.now(timezone.utc).isoformat()
    with get_db() as conn:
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
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO activity_history (mode, language, query, summary, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (mode, language, query, summary[:1500], now),
        )


def list_history(limit: int = 20) -> list[dict]:
    with get_db() as conn:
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
    with get_db() as conn:
        cur = conn.execute("DELETE FROM activity_history")
        return cur.rowcount
