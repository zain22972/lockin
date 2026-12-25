"""FastAPI endpoints for Co-op Lock In Rooms (multi-person accountability sessions)."""

from __future__ import annotations

from typing import Literal, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from backend.services.coop_rooms import (
    add_demo_buddy,
    create_room,
    get_room,
    join_room,
    send_nudge,
    sync_member,
)

router = APIRouter(prefix="/coop", tags=["coop-rooms"])

Character = Literal["male", "female"]
Tier = Literal["good", "mid", "bad"]
TimerPhase = Literal["idle", "running", "paused", "completed"]


class CreateRoomRequest(BaseModel):
    host_name: str = Field(min_length=1, max_length=32)
    character: Character = "male"
    tier: Tier = "mid"
    score: int = Field(default=60, ge=0, le=100)
    task: str = Field(default="", max_length=160)
    steps_done: int = Field(default=0, ge=0, le=20)
    steps_total: int = Field(default=3, ge=0, le=20)
    timer_phase: TimerPhase = "idle"


class JoinRoomRequest(BaseModel):
    name: str = Field(min_length=1, max_length=32)
    character: Character = "female"
    tier: Tier = "mid"
    score: int = Field(default=60, ge=0, le=100)
    task: str = Field(default="", max_length=160)
    steps_done: int = Field(default=0, ge=0, le=20)
    steps_total: int = Field(default=3, ge=0, le=20)
    timer_phase: TimerPhase = "idle"


class SyncMemberRequest(BaseModel):
    member_id: str = Field(min_length=1, max_length=64)
    character: Optional[Character] = None
    tier: Optional[Tier] = None
    score: Optional[int] = Field(default=None, ge=0, le=100)
    task: Optional[str] = Field(default=None, max_length=160)
    steps_done: Optional[int] = Field(default=None, ge=0, le=20)
    steps_total: Optional[int] = Field(default=None, ge=0, le=20)
    timer_phase: Optional[TimerPhase] = None


class NudgeRequest(BaseModel):
    member_id: str = Field(min_length=1, max_length=64)
    message: str = Field(min_length=1, max_length=200)


@router.post("/rooms")
def api_create_room(payload: CreateRoomRequest) -> dict:
    return create_room(
        host_name=payload.host_name,
        character=payload.character,
        tier=payload.tier,
        score=payload.score,
        task=payload.task,
        steps_done=payload.steps_done,
        steps_total=payload.steps_total,
        timer_phase=payload.timer_phase,
    )


@router.get("/rooms/{code}")
def api_get_room(code: str) -> dict:
    room = get_room(code)
    if not room:
        raise HTTPException(status_code=404, detail=f"Co-op room '{code}' not found.")
    return room


@router.post("/rooms/{code}/join")
def api_join_room(code: str, payload: JoinRoomRequest) -> dict:
    try:
        room = join_room(
            code,
            name=payload.name,
            character=payload.character,
            tier=payload.tier,
            score=payload.score,
            task=payload.task,
            steps_done=payload.steps_done,
            steps_total=payload.steps_total,
            timer_phase=payload.timer_phase,
        )
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    if not room:
        raise HTTPException(status_code=404, detail=f"Co-op room '{code}' not found.")
    return room


@router.post("/rooms/{code}/sync")
def api_sync_member(code: str, payload: SyncMemberRequest) -> dict:
    room = sync_member(
        code,
        member_id=payload.member_id,
        character=payload.character,
        tier=payload.tier,
        score=payload.score,
        task=payload.task,
        steps_done=payload.steps_done,
        steps_total=payload.steps_total,
        timer_phase=payload.timer_phase,
    )
    if not room:
        raise HTTPException(status_code=404, detail="Room or member not found.")
    return room


@router.post("/rooms/{code}/nudge")
def api_send_nudge(code: str, payload: NudgeRequest) -> dict:
    room = send_nudge(code, member_id=payload.member_id, message=payload.message)
    if not room:
        raise HTTPException(status_code=404, detail="Room or member not found.")
    return room


@router.post("/rooms/{code}/demo-buddy")
def api_add_demo_buddy(code: str) -> dict:
    try:
        room = add_demo_buddy(code)
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    if not room:
        raise HTTPException(status_code=404, detail=f"Co-op room '{code}' not found.")
    return room
