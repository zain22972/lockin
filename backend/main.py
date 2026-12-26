"""LOCK IN — FastAPI backend.

Part 2: voice in (Saaras), voice roast out (Bulbul), bot behaviour system.
"""

import os
from typing import List, Literal, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

load_dotenv()  # loads .env; never overrides real env vars

from backend.routes.coop import router as coop_router
from backend.routes.sarvam_labs import router as sarvam_labs_router
from backend.routes.visits import router as visits_router
from backend.services.sarvam_auth import is_mock_mode, reset_request_sarvam_key, set_request_sarvam_key
from backend.services.sarvam_llm import roast_and_plan
from backend.services.sarvam_stt import transcribe
from backend.services.sarvam_tts import bulbul_language_code, resolve_speaker, speak

Language = Literal["hyderabadi", "hinglish", "hindi", "english", "kannada", "malayalam", "telugu"]
RoastTier = Literal["clean", "mild", "unfiltered"]
DEFAULT_CORS_ORIGINS = (
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000"
)


def cors_origins() -> List[str]:
    """Comma-separated CORS_ORIGINS env var (e.g. the Vercel URL); local dev fallback."""
    raw = os.environ.get("CORS_ORIGINS") or DEFAULT_CORS_ORIGINS
    return [o.strip().rstrip("/") for o in raw.split(",") if o.strip()]


app = FastAPI(title="LOCK IN", version="0.2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins(),
    allow_origin_regex=os.environ.get("CORS_ORIGIN_REGEX") or None,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def sarvam_byok_middleware(request: Request, call_next):
    """Optional per-request BYOK header (`X-Sarvam-Api-Key`) for live Sarvam testing."""
    token = set_request_sarvam_key(request.headers.get("x-sarvam-api-key"))
    try:
        return await call_next(request)
    finally:
        reset_request_sarvam_key(token)


app.include_router(sarvam_labs_router)
app.include_router(coop_router)
app.include_router(visits_router)


# ---------- schemas ----------


class TaskRequest(BaseModel):
    task: str = Field(min_length=1, max_length=500)
    roast_intensity: int = Field(default=50, ge=0, le=100)  # slider 0-100
    swear_filter: bool = True  # default ON = zero swears
    character: Literal["male", "female"] = "male"
    tasks_done: int = Field(default=0, ge=0)
    tasks_delayed: int = Field(default=0, ge=0)
    streak: int = Field(default=0, ge=0)
    language: Language = "hyderabadi"  # default Hyderabadi (Roman slang)
    # Part 5 (optional, backward compatible): clean | mild | unfiltered overrides swear_filter
    roast_tier: Optional[RoastTier] = None
    persona: Optional[str] = None


class TaskResponse(BaseModel):
    roast: str
    steps: List[str]
    first_step_done: str
    task_type: str
    bot_state: str
    bot_tier: str
    score: int
    source: str
    language: str


class VoiceTaskResponse(TaskResponse):
    transcript: str
    transcript_source: str


class RoastVoiceRequest(BaseModel):
    text: str = Field(min_length=1, max_length=2500)
    language: Language = "hyderabadi"
    language_code: Optional[str] = None  # optional explicit Bulbul override
    speaker: Optional[str] = None
    character: Optional[Literal["male", "female"]] = None  # optional: derive matching speaker
    persona: Optional[str] = None
    roast_tier: Optional[RoastTier] = None


class RoastVoiceResponse(BaseModel):
    audio_base64: str
    source: str
    language_code: str
    speaker: Optional[str] = None


# ---------- endpoints ----------


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "app": "lock-in",
        "milestone": "part2",
        "sarvam_mode": "mock" if is_mock_mode() else "live",
    }


@app.get("/status")
def status(request: Request) -> dict:
    """Honest data-source status for UI badges: server key vs BYOK vs mock/demo."""
    byok = bool((request.headers.get("x-sarvam-api-key") or "").strip())
    server_live = not is_mock_mode()
    if byok:
        mode, label = "byok", "Live · your Sarvam key"
    elif server_live:
        mode, label = "live", "Live · Sarvam AI"
    else:
        mode, label = "mock", "Demo mode · mock data"
    return {"mode": mode, "label": label, "byok": byok, "server_live": server_live}


@app.post("/task", response_model=TaskResponse)
def create_task(payload: TaskRequest) -> dict:
    """Delayed task in -> bot-state-aware roast + 3 steps + first action (Sarvam 105B)."""
    return roast_and_plan(
        task=payload.task,
        roast_intensity=payload.roast_intensity,
        swear_filter=payload.swear_filter,
        character=payload.character,
        tasks_done=payload.tasks_done,
        tasks_delayed=payload.tasks_delayed,
        streak=payload.streak,
        language=payload.language,
        roast_tier=payload.roast_tier,
        persona=payload.persona,
    )


@app.post("/voice-task", response_model=VoiceTaskResponse)
def create_voice_task(
    file: UploadFile = File(...),
    roast_intensity: int = Query(default=50, ge=0, le=100),
    swear_filter: bool = Query(default=True),
    character: Literal["male", "female"] = Query(default="male"),
    tasks_done: int = Query(default=0, ge=0),
    tasks_delayed: int = Query(default=0, ge=0),
    streak: int = Query(default=0, ge=0),
    language: Language = Query(default="hyderabadi"),
    roast_tier: Optional[RoastTier] = Query(default=None),
    persona: Optional[str] = Query(default=None),
) -> dict:
    """Voice in (Saaras STT, transcript preserved as spoken) -> roast + plan (Sarvam 105B)."""
    audio = file.file.read()
    stt = transcribe(audio, filename=file.filename or "audio.wav")
    result = roast_and_plan(
        task=stt["transcript"],
        roast_intensity=roast_intensity,
        swear_filter=swear_filter,
        character=character,
        tasks_done=tasks_done,
        tasks_delayed=tasks_delayed,
        streak=streak,
        language=language,
        roast_tier=roast_tier,
        persona=persona,
    )
    result["transcript"] = stt["transcript"]
    result["transcript_source"] = stt["source"]
    return result


@app.post("/roast-voice", response_model=RoastVoiceResponse)
def roast_voice(payload: RoastVoiceRequest) -> dict:
    """Coach text -> spoken audio, base64 WAV (Bulbul TTS). Hyderabadi/Hinglish/Hindi = hi-IN, English = en-IN."""
    code = payload.language_code or bulbul_language_code(payload.language)
    try:
        speaker = resolve_speaker(payload.speaker, payload.character, payload.language)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    result = speak(text=payload.text, language_code=code, speaker=speaker)
    result["speaker"] = speaker
    return result
