"""In-memory Co-op Lock In Rooms service.

Allows two or more people to Lock In together via a 6-character room code or
shareable invite URL (`?room=LOCK-XXXX`), sync live checklist/timer/momentum
progress, and send accountability nudges.

Bounded (max 200 hot rooms, max 6 members/room, max 25 feed events/room). Every mutation is
also written to SQLite (see `coop_store`) so rooms survive serverless cold starts / restarts.
"""

from __future__ import annotations

import secrets
import string
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Literal, Optional

from backend.services import coop_store

Character = Literal["male", "female"]
Tier = Literal["good", "mid", "bad"]
TimerPhase = Literal["idle", "running", "paused", "completed"]

_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
_MAX_ROOMS = 200
_MAX_MEMBERS = 6
_MAX_NUDGES = 25

_ROOMS: Dict[str, Dict[str, Any]] = {}


def _get_room_record(raw_code: str) -> Optional[Dict[str, Any]]:
    """Hot in-memory room, falling back to the persistent SQLite copy (serverless cold start)."""
    code = _normalize_code(raw_code)
    room = _ROOMS.get(code)
    if room:
        return room
    stored = coop_store.load_room(code)
    if stored:
        _ROOMS[code] = stored
    return stored


def _persist(room: Dict[str, Any]) -> None:
    coop_store.save_room(room["code"], room)


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _normalize_code(raw: str) -> str:
    cleaned = "".join(ch for ch in (raw or "").upper() if ch.isalnum() or ch == "-")
    if cleaned and not cleaned.startswith("LOCK-") and len(cleaned) == 4:
        return f"LOCK-{cleaned}"
    return cleaned


def _generate_code() -> str:
    for _ in range(20):
        suffix = "".join(secrets.choice(_CODE_ALPHABET) for _ in range(4))
        code = f"LOCK-{suffix}"
        if code not in _ROOMS:
            return code
    return f"LOCK-{uuid.uuid4().hex[:4].upper()}"


def _compute_squad_aura(members: List[Dict[str, Any]]) -> int:
    total = 0
    for m in members:
        total += int(m.get("steps_done", 0)) * 15
        if m.get("timer_phase") == "running":
            total += 20
        elif m.get("timer_phase") == "completed":
            total += 40
        if m.get("tier") == "good":
            total += 25
        elif m.get("tier") == "mid":
            total += 10
    if len(members) >= 2:
        total += 25  # Co-op accountability bonus
    return total


def _serialize_room(room: Dict[str, Any], member_id: Optional[str] = None) -> Dict[str, Any]:
    members = list(room["members"].values())
    payload: Dict[str, Any] = {
        "code": room["code"],
        "created_at": room["created_at"],
        "updated_at": room["updated_at"],
        "members": members,
        "member_count": len(members),
        "squad_aura": _compute_squad_aura(members),
        "nudges": list(room["nudges"]),
    }
    if member_id is not None:
        payload["member_id"] = member_id
    return payload


def _append_nudge(room: Dict[str, Any], sender: str, text: str, kind: str = "nudge") -> Dict[str, Any]:
    entry = {
        "id": f"ndg_{uuid.uuid4().hex[:8]}",
        "sender": sender[:40],
        "text": text[:200],
        "kind": kind,
        "at": _utc_now_iso(),
    }
    room["nudges"].append(entry)
    if len(room["nudges"]) > _MAX_NUDGES:
        room["nudges"] = room["nudges"][-_MAX_NUDGES:]
    room["updated_at"] = entry["at"]
    return entry


def create_room(
    *,
    host_name: str,
    character: Character = "male",
    tier: Tier = "mid",
    score: int = 60,
    task: str = "",
    steps_done: int = 0,
    steps_total: int = 3,
    timer_phase: TimerPhase = "idle",
) -> Dict[str, Any]:
    if len(_ROOMS) >= _MAX_ROOMS:
        oldest = next(iter(_ROOMS))
        _ROOMS.pop(oldest, None)

    code = _generate_code()
    now = _utc_now_iso()
    member_id = f"mem_{uuid.uuid4().hex[:8]}"
    safe_name = (host_name or "Host").strip()[:32] or "Host"

    member = {
        "id": member_id,
        "name": safe_name,
        "is_host": True,
        "is_demo": False,
        "character": character,
        "tier": tier,
        "score": max(0, min(100, int(score))),
        "task": (task or "Choosing a task…").strip()[:160],
        "steps_done": max(0, int(steps_done)),
        "steps_total": max(0, int(steps_total)),
        "timer_phase": timer_phase,
        "updated_at": now,
    }

    room: Dict[str, Any] = {
        "code": code,
        "created_at": now,
        "updated_at": now,
        "members": {member_id: member},
        "nudges": [],
    }
    _append_nudge(room, safe_name, f"{safe_name} opened room {code}. Share the code so a friend can join!", kind="system")
    _ROOMS[code] = room
    _persist(room)
    return _serialize_room(room, member_id=member_id)


def get_room(code: str) -> Optional[Dict[str, Any]]:
    room = _get_room_record(code)
    if not room:
        return None
    return _serialize_room(room)


def join_room(
    code: str,
    *,
    name: str,
    character: Character = "female",
    tier: Tier = "mid",
    score: int = 60,
    task: str = "",
    steps_done: int = 0,
    steps_total: int = 3,
    timer_phase: TimerPhase = "idle",
    is_demo: bool = False,
) -> Optional[Dict[str, Any]]:
    room = _get_room_record(code)
    if not room:
        return None
    if len(room["members"]) >= _MAX_MEMBERS:
        raise ValueError(f"Room {room['code']} is full (max {_MAX_MEMBERS} people).")

    now = _utc_now_iso()
    member_id = f"mem_{uuid.uuid4().hex[:8]}"
    safe_name = (name or "Study Buddy").strip()[:32] or "Study Buddy"

    room["members"][member_id] = {
        "id": member_id,
        "name": safe_name,
        "is_host": False,
        "is_demo": is_demo,
        "character": character,
        "tier": tier,
        "score": max(0, min(100, int(score))),
        "task": (task or "Locking in together").strip()[:160],
        "steps_done": max(0, int(steps_done)),
        "steps_total": max(0, int(steps_total)),
        "timer_phase": timer_phase,
        "updated_at": now,
    }
    _append_nudge(room, safe_name, f"{safe_name} joined the Lock In squad!", kind="join")
    _persist(room)
    return _serialize_room(room, member_id=member_id)


def sync_member(
    code: str,
    *,
    member_id: str,
    character: Optional[Character] = None,
    tier: Optional[Tier] = None,
    score: Optional[int] = None,
    task: Optional[str] = None,
    steps_done: Optional[int] = None,
    steps_total: Optional[int] = None,
    timer_phase: Optional[TimerPhase] = None,
) -> Optional[Dict[str, Any]]:
    room = _get_room_record(code)
    if not room or member_id not in room["members"]:
        return None
    m = room["members"][member_id]
    now = _utc_now_iso()
    if character is not None:
        m["character"] = character
    if tier is not None:
        m["tier"] = tier
    if score is not None:
        m["score"] = max(0, min(100, int(score)))
    if task is not None and task.strip():
        m["task"] = task.strip()[:160]
    if steps_done is not None:
        m["steps_done"] = max(0, int(steps_done))
    if steps_total is not None:
        m["steps_total"] = max(0, int(steps_total))
    if timer_phase is not None:
        m["timer_phase"] = timer_phase
    m["updated_at"] = now
    room["updated_at"] = now
    _persist(room)
    return _serialize_room(room, member_id=member_id)


def send_nudge(code: str, *, member_id: str, message: str) -> Optional[Dict[str, Any]]:
    room = _get_room_record(code)
    if not room or member_id not in room["members"]:
        return None
    sender = room["members"][member_id]["name"]
    clean = (message or "Lock in! No larping!").strip()[:200] or "Lock in! No larping!"
    _append_nudge(room, sender, clean, kind="nudge")
    _persist(room)
    return _serialize_room(room, member_id=member_id)


def add_demo_buddy(code: str) -> Optional[Dict[str, Any]]:
    """Add a simulated accountability buddy so a solo user can test Co-op features."""
    room = _get_room_record(code)
    if not room:
        return None
    demos = [
        ("Aisha (Buddy)", "female", "good", 84, "DBMS Normalization + past papers", 2, 3, "running"),
        ("Kabir (Buddy)", "male", "mid", 58, "RAG embeddings lab report", 1, 3, "running"),
        ("Riya (Buddy)", "female", "good", 78, "OS scheduling revision", 3, 3, "completed"),
    ]
    existing_names = {m["name"] for m in room["members"].values()}
    pick = next((d for d in demos if d[0] not in existing_names), demos[0])
    return join_room(
        code,
        name=pick[0],
        character=pick[1],  # type: ignore[arg-type]
        tier=pick[2],  # type: ignore[arg-type]
        score=pick[3],
        task=pick[4],
        steps_done=pick[5],
        steps_total=pick[6],
        timer_phase=pick[7],  # type: ignore[arg-type]
        is_demo=True,
    )
