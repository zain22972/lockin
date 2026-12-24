"""LOCK IN — FastAPI backend. M1: health + task roast/plan endpoint."""

from typing import List

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from backend.services.sarvam_llm import DEFAULT_ROAST_LEVEL, roast_and_plan

app = FastAPI(title="LOCK IN", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class TaskIn(BaseModel):
    task: str = Field(min_length=1, max_length=500)
    roast_level: str = DEFAULT_ROAST_LEVEL


class TaskOut(BaseModel):
    roast: str
    steps: List[str]
    source: str


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "app": "lock-in", "milestone": "M1"}


@app.post("/task", response_model=TaskOut)
def create_task(payload: TaskIn) -> dict:
    """Delayed task in -> Gen Z roast + 3 lock-in steps out (Sarvam 105B)."""
    return roast_and_plan(payload.task, payload.roast_level)
