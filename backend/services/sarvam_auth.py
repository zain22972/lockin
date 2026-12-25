"""Per-request Sarvam API key resolution (env var or optional BYOK X-Sarvam-Api-Key header).

Never logs or persists user-supplied keys. A request-scoped key automatically switches
that single request out of mock mode into live Sarvam API mode without affecting other users.
"""

from __future__ import annotations

import os
from contextvars import ContextVar, Token
from typing import Optional

_REQUEST_SARVAM_KEY: ContextVar[Optional[str]] = ContextVar("lockin_request_sarvam_key", default=None)


def set_request_sarvam_key(key: Optional[str]) -> Token[Optional[str]]:
    cleaned = (key or "").strip() or None
    return _REQUEST_SARVAM_KEY.set(cleaned)


def reset_request_sarvam_key(token: Token[Optional[str]]) -> None:
    _REQUEST_SARVAM_KEY.reset(token)


def get_request_sarvam_key() -> Optional[str]:
    return _REQUEST_SARVAM_KEY.get()


def resolve_sarvam_api_key() -> str:
    req_key = _REQUEST_SARVAM_KEY.get()
    if req_key:
        return req_key
    return (os.environ.get("SARVAM_API_KEY") or "").strip()


def is_mock_mode() -> bool:
    """Return True unless a live Sarvam key is active.

    A per-request BYOK header always enables live mode for that request;
    otherwise USE_MOCK_SARVAM=true or a missing SARVAM_API_KEY keeps mock mode active.
    """
    if _REQUEST_SARVAM_KEY.get():
        return False
    flag = (os.environ.get("USE_MOCK_SARVAM") or "").strip().lower()
    if flag in {"1", "true", "yes"}:
        return True
    return not bool((os.environ.get("SARVAM_API_KEY") or "").strip())
