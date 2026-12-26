"""Visit counter endpoints: POST /visits records a page view, GET /visits reads stats."""

from __future__ import annotations

from fastapi import APIRouter
from pydantic import BaseModel, Field

from backend.services.visits import get_stats, record_visit

router = APIRouter(prefix="/visits", tags=["visits"])


class VisitRequest(BaseModel):
    visitor_id: str = Field(default="", max_length=128)


@router.post("")
def create_visit(body: VisitRequest) -> dict:
    return record_visit(body.visitor_id)


@router.get("")
def read_visits() -> dict:
    return get_stats()
