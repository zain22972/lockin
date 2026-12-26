"""SQLite persistence for Co-op Lock In Rooms.

Serverless deployments (Vercel) run each request in a fresh lambda, so the in-memory
`_ROOMS` dict alone loses rooms between requests. This store keeps rooms on a small
SQLite file (one JSON blob per room code) so a squad room survives server restarts.

Env:
- LOCKIN_DB_PATH: sqlite file path (default: /tmp/lockin_coop.sqlite3 on serverless,
  ./lockin_coop.sqlite3 locally). /tmp is the only writable path on Vercel.
- LOCKIN_COOP_DISABLE_DB=1: force memory-only mode (tests).
"""

from __future__ import annotations

import json
import os
import sqlite3
import tempfile
import threading
import time
from typing import Any, Dict, Optional

_TTL_SECONDS = 6 * 60 * 60  # rooms expire after 6 idle hours
_MAX_PERSISTED = 500
_lock = threading.Lock()
_initialized = False
_warned = False


def db_path() -> str:
    explicit = os.environ.get("LOCKIN_DB_PATH")
    if explicit:
        return explicit
    if os.environ.get("VERCEL") or os.environ.get("AWS_LAMBDA_FUNCTION_NAME"):
        return "/tmp/lockin_coop.sqlite3"
    return os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "lockin_coop.sqlite3")


def enabled() -> bool:
    return os.environ.get("LOCKIN_COOP_DISABLE_DB", "") not in ("1", "true", "yes")


def _connect() -> sqlite3.Connection:
    conn = sqlite3.connect(db_path(), timeout=2.0, check_same_thread=False)
    conn.execute(
        "CREATE TABLE IF NOT EXISTS coop_rooms (code TEXT PRIMARY KEY, updated_at REAL NOT NULL, payload TEXT NOT NULL)"
    )
    return conn


def _init() -> bool:
    global _initialized, _warned
    if not enabled():
        return False
    if _initialized:
        return True
    with _lock:
        if _initialized:
            return True
        try:
            # Touch the directory so a missing tmp dir never crashes us.
            os.makedirs(os.path.dirname(db_path()) or ".", exist_ok=True)
            with _connect() as conn:
                conn.execute("DELETE FROM coop_rooms WHERE updated_at < ?", (time.time() - _TTL_SECONDS,))
            _initialized = True
            return True
        except Exception as exc:  # pragma: no cover - depends on host FS
            if not _warned:
                import logging

                logging.getLogger("lockin.coop").warning("Co-op sqlite unavailable (%s) — memory only", exc)
                _warned = True
            return False


def save_room(code: str, payload: Dict[str, Any]) -> None:
    if not _init():
        return
    try:
        with _lock, _connect() as conn:
            conn.execute(
                "INSERT INTO coop_rooms (code, updated_at, payload) VALUES (?, ?, ?) "
                "ON CONFLICT(code) DO UPDATE SET updated_at=excluded.updated_at, payload=excluded.payload",
                (code, time.time(), json.dumps(payload)),
            )
            conn.execute(
                "DELETE FROM coop_rooms WHERE code NOT IN "
                "(SELECT code FROM coop_rooms ORDER BY updated_at DESC LIMIT ?)",
                (_MAX_PERSISTED,),
            )
    except Exception:  # pragma: no cover
        pass


def load_room(code: str) -> Optional[Dict[str, Any]]:
    if not _init():
        return None
    try:
        with _lock, _connect() as conn:
            row = conn.execute("SELECT payload, updated_at FROM coop_rooms WHERE code = ?", (code,)).fetchone()
    except Exception:  # pragma: no cover
        return None
    if not row:
        return None
    payload_text, updated_at = row
    if time.time() - float(updated_at) > _TTL_SECONDS:
        return None
    try:
        return json.loads(payload_text)
    except Exception:  # pragma: no cover
        return None


def reset_for_tests(path: Optional[str] = None) -> None:
    """Point the store at a temp DB and drop the cached handle (tests only)."""
    global _initialized, _warned
    os.environ.pop("LOCKIN_COOP_DISABLE_DB", None)
    os.environ["LOCKIN_DB_PATH"] = path or os.path.join(tempfile.mkdtemp(), "coop_test.sqlite3")
    _initialized = False
    _warned = False
