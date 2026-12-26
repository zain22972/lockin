"""Tiny privacy-safe visit counter (page views + unique visitors).

- No cookies, no IPs, no user agents stored. The frontend sends a random
  per-browser id; we keep only a salted SHA-256 prefix to count unique visitors.
- Persists to a small JSON file (VISITS_DB, default ./lockin_visits.json) so counts
  survive restarts. If the filesystem is read-only (serverless), it degrades to an
  in-memory counter for the life of the process.
"""

from __future__ import annotations

import hashlib
import json
import os
import threading
import time
from datetime import date
from typing import Any, Dict, List

_LOCK = threading.Lock()
_VISITORS_CAP = 50_000
_DAYS_KEPT = 30


def _path() -> str:
    return os.environ.get("VISITS_DB") or os.path.join(os.getcwd(), "lockin_visits.json")


def _today() -> str:
    return date.today().isoformat()


def _empty() -> Dict[str, Any]:
    return {"total": 0, "visitors": [], "daily": {}, "created_at": time.time()}


def _load() -> Dict[str, Any]:
    try:
        with open(_path(), "r", encoding="utf-8") as fh:
            data = json.load(fh)
        if not isinstance(data, dict):
            return _empty()
        data.setdefault("total", 0)
        data.setdefault("visitors", [])
        data.setdefault("daily", {})
        return data
    except (OSError, ValueError):
        return _empty()


def _save(data: Dict[str, Any]) -> None:
    try:
        tmp = f"{_path()}.tmp"
        with open(tmp, "w", encoding="utf-8") as fh:
            json.dump(data, fh)
        os.replace(tmp, _path())
    except OSError:
        pass  # read-only fs: keep the in-memory copy only


def _hash(visitor_id: str) -> str:
    salt = os.environ.get("VISITS_SALT") or "lockin-visits-v1"
    return hashlib.sha256(f"{salt}:{visitor_id}".encode("utf-8")).hexdigest()[:16]


def _public(data: Dict[str, Any]) -> Dict[str, Any]:
    daily: Dict[str, int] = data.get("daily", {})
    today = _today()
    last7 = sorted(daily.items())[-7:]
    return {
        "total_views": int(data.get("total", 0)),
        "unique_visitors": len(data.get("visitors", [])),
        "today_views": int(daily.get(today, 0)),
        "last_7_days": [{"date": d, "views": int(v)} for d, v in last7],
    }


def record_visit(visitor_id: str = "") -> Dict[str, Any]:
    """Count one page view; `visitor_id` (optional) de-duplicates unique visitors."""
    with _LOCK:
        data = _load()
        data["total"] = int(data.get("total", 0)) + 1
        today = _today()
        daily: Dict[str, int] = data.setdefault("daily", {})
        daily[today] = int(daily.get(today, 0)) + 1
        if len(daily) > _DAYS_KEPT:
            for old in sorted(daily)[:-_DAYS_KEPT]:
                daily.pop(old, None)
        visitors: List[str] = data.setdefault("visitors", [])
        vid = (visitor_id or "").strip()[:128]
        if vid:
            h = _hash(vid)
            if h not in set(visitors):
                visitors.append(h)
                if len(visitors) > _VISITORS_CAP:
                    del visitors[: len(visitors) - _VISITORS_CAP]
        _save(data)
        return _public(data)


def get_stats() -> Dict[str, Any]:
    with _LOCK:
        return _public(_load())
