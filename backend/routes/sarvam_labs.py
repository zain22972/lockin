"""Skeleton FastAPI endpoints for Sarvam Document AI and Sarvam Voice Agents (Samvaad).

All endpoints work out of the box in mock/skeleton mode (zero Sarvam credits) and
follow the documented contracts at https://docs.sarvam.ai.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List, Literal, Optional

from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from backend.services.sarvam_agent import (
    build_agent_blueprint,
    build_agentic_plan,
    create_session_skeleton,
    get_agent_status,
    stream_agentic_plan,
)
from backend.services.sarvam_doc_ai import (
    SUPPORTED_EXTENSIONS,
    get_job_results,
    get_job_status,
    submit_parse_job,
)
from backend.services.sarvam_dictate import dictate_brain_dump
from backend.services.sarvam_prism import judge_with_prism
from backend.services.sarvam_translate import translate_batch, translate_text

router = APIRouter(tags=["sarvam-labs-skeleton"])

Language = Literal["hyderabadi", "hinglish", "hindi", "english", "kannada", "malayalam", "telugu"]
Character = Literal["male", "female"]
RoastTier = Literal["clean", "mild", "unfiltered"]
OutputFormat = Literal["md", "html", "json"]
ContentType = Literal["printed", "handwritten", "mixed"]

MAX_UPLOAD_BYTES = 15 * 1024 * 1024  # 15 MB safety guard


class DocAiParseResponse(BaseModel):
    job_id: str
    run_id: Optional[str] = None
    status: str
    filename: str
    language: str
    output_format: OutputFormat
    content_type: ContentType
    model: str
    endpoint: str
    source: str
    skeleton: bool = True
    markdown: str = ""
    blocks: List[Dict[str, Any]] = Field(default_factory=list)
    checklist_steps: List[str] = Field(default_factory=list)
    suggested_task: str = ""
    pages: int = 1
    word_count: int = 0
    pages_total: int = 1
    pages_sent: int = 1
    truncated: bool = False
    text_kept_chars: int = 0
    text_dropped_chars: int = 0
    est_tokens: int = 0
    cached: bool = False
    usage: Dict[str, Any] = Field(default_factory=dict)


class DocAiStatusResponse(BaseModel):
    job_id: str
    status: str
    pipeline: str
    model: str
    created_at: Optional[str] = None
    updated_at: Optional[str] = None
    usage: Dict[str, Any] = Field(default_factory=dict)
    documents: List[Dict[str, Any]] = Field(default_factory=list)
    source: str
    skeleton: bool = True


class DocAiResultsResponse(BaseModel):
    job_id: str
    status: str
    type: str
    output_format: OutputFormat
    model: str
    filename: str
    markdown: str
    blocks: List[Dict[str, Any]] = Field(default_factory=list)
    checklist_steps: List[str] = Field(default_factory=list)
    suggested_task: str
    pages: int = 1
    word_count: int = 0
    source: str
    skeleton: bool = True


class AgentBlueprintRequest(BaseModel):
    character: Character = "male"
    language: Language = "hyderabadi"
    roast_tier: RoastTier = "clean"
    task: str = Field(default="Study RAG embeddings", max_length=240)
    bot_state: str = Field(default="Performative Bot", max_length=64)


class AgentSessionRequest(AgentBlueprintRequest):
    user_id: str = Field(default="lockin-demo-user", min_length=1, max_length=64)


class AgentPlanRequest(BaseModel):
    utterance: str = Field(min_length=2, max_length=300)
    character: Character = "male"
    language: Language = "hyderabadi"
    roast_tier: RoastTier = "clean"
    bot_state: str = Field(default="Performative Bot", max_length=64)


class PrismJudgeRequest(BaseModel):
    task: str = Field(default="", max_length=300)
    steps: List[str] = Field(default_factory=list)
    user_text: str = Field(min_length=1, max_length=1000)
    language: Language = "hyderabadi"
    mode: Literal["teach_back", "excuse"] = "teach_back"


class TranslateRequest(BaseModel):
    text: str = Field(min_length=1, max_length=1000)
    target_language: Language = "english"
    source_language: str = "auto"
    mode: Literal["formal", "modern-colloquial", "classic-colloquial", "code-mixed"] = "modern-colloquial"


class TranslateBatchRequest(BaseModel):
    texts: List[str] = Field(min_length=1, max_length=15)
    target_language: Language = "english"
    source_language: str = "auto"
    mode: Literal["formal", "modern-colloquial", "classic-colloquial", "code-mixed"] = "modern-colloquial"


@router.post("/doc-ai/parse", response_model=DocAiParseResponse)
def parse_document(
    file: Optional[UploadFile] = File(default=None),
    sample_name: str = Form(default="RAG_Embeddings_Notes.pdf"),
    pasted_text: str = Form(default=""),
    language: str = Form(default="en-IN"),
    output_format: OutputFormat = Form(default="md"),
    content_type: ContentType = Form(default="mixed"),
    max_pages: int = Form(default=10),
) -> dict:
    """Submit a study document (or sample filename) to the Sarvam Document AI skeleton."""
    if file is not None:
        filename = file.filename or "study-notes.pdf"
        ext = Path(filename).suffix.lower()
        if ext and ext not in SUPPORTED_EXTENSIONS:
            raise HTTPException(
                status_code=422,
                detail=f"Unsupported file extension '{ext}'. Supported: {', '.join(sorted(SUPPORTED_EXTENSIONS))}",
            )
        raw = file.file.read(MAX_UPLOAD_BYTES + 1)
        if len(raw) > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail="File exceeds 15 MB skeleton upload limit.")
        mime = file.content_type or "application/pdf"
    else:
        filename = Path(sample_name or "RAG_Embeddings_Notes.pdf").name
        raw = b""
        mime = "application/pdf"

    return submit_parse_job(
        raw,
        filename=filename,
        pasted_text=pasted_text,
        language=language,
        output_format=output_format,
        content_type=content_type,
        mime_type=mime,
        max_pages=max_pages,
    )


@router.get("/doc-ai/jobs/{job_id}/status", response_model=DocAiStatusResponse)
def doc_ai_job_status(job_id: str) -> dict:
    """Poll status for a Sarvam Document AI job."""
    return get_job_status(job_id)


@router.get("/doc-ai/jobs/{job_id}/results", response_model=DocAiResultsResponse)
def doc_ai_job_results(
    job_id: str,
    format: OutputFormat = Query(default="md"),
) -> dict:
    """Fetch parsed blocks/markdown and a suggested LOCK IN task prompt for a Document AI job."""
    return get_job_results(job_id, output_format=format)


@router.get("/agent/status")
def agent_status() -> dict:
    """Inspect Sarvam Voice Agents (Samvaad) skeleton readiness & documented service URLs."""
    return get_agent_status()


@router.post("/agent/blueprint")
def agent_blueprint(payload: AgentBlueprintRequest) -> dict:
    """Generate a LOCK IN Accountability Voice Agent blueprint for Samvaad."""
    return build_agent_blueprint(
        character=payload.character,
        language=payload.language,
        roast_tier=payload.roast_tier,
        task=payload.task,
        bot_state=payload.bot_state,
    )


@router.post("/agent/session")
def agent_session(payload: AgentSessionRequest) -> dict:
    """Create a headless Samvaad session skeleton (InteractionConfig + mock call preview)."""
    return create_session_skeleton(
        user_id=payload.user_id,
        character=payload.character,
        language=payload.language,
        roast_tier=payload.roast_tier,
        task=payload.task,
        bot_state=payload.bot_state,
    )


@router.post("/agent/plan")
def agent_plan(payload: AgentPlanRequest) -> dict:
    """Turn any spoken/typed goal (including cooking plans) into an executable Lock In plan."""
    utterance = payload.utterance.strip()
    if len(utterance) < 2:
        raise HTTPException(status_code=422, detail="Please tell the agent what you want to plan.")
    return build_agentic_plan(
        utterance=utterance,
        character=payload.character,
        language=payload.language,
        roast_tier=payload.roast_tier,
        bot_state=payload.bot_state,
    )


@router.post("/agent/plan/stream")
def agent_plan_stream(payload: AgentPlanRequest) -> StreamingResponse:
    """Stream an agentic Lock In plan over Server-Sent Events (SSE)."""
    utterance = payload.utterance.strip()
    if len(utterance) < 2:
        raise HTTPException(status_code=422, detail="Please tell the agent what you want to plan.")
    return StreamingResponse(
        stream_agentic_plan(
            utterance=utterance,
            character=payload.character,
            language=payload.language,
            roast_tier=payload.roast_tier,
            bot_state=payload.bot_state,
        ),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.post("/prism/judge")
def prism_judge(payload: PrismJudgeRequest) -> dict:
    """Run Sarvam Prism calibrated probability judgment for Teach Back, Excuses & Card-Rarity Boost."""
    return judge_with_prism(
        task=payload.task,
        steps=payload.steps,
        user_text=payload.user_text,
        language=payload.language,
        mode=payload.mode,
    )


@router.post("/translate")
def mayura_translate(payload: TranslateRequest) -> dict:
    """Translate text between LOCK IN's 7 Indian languages using Sarvam Mayura (mayura:v1)."""
    return translate_text(
        text=payload.text,
        target_language=payload.target_language,
        source_language=payload.source_language,
        mode=payload.mode,
    )


@router.post("/translate/batch")
def mayura_translate_batch(payload: TranslateBatchRequest) -> dict:
    """Batch-translate active plan steps, prep checklists, or Co-op nudges via Mayura."""
    return translate_batch(
        texts=payload.texts,
        target_language=payload.target_language,
        source_language=payload.source_language,
        mode=payload.mode,
    )


@router.post("/dictate/clean")
def dictate_clean(
    file: Optional[UploadFile] = File(default=None),
    raw_text: str = Form(default=""),
    language: Language = Form(default="hyderabadi"),
    style_rules: str = Form(default=""),
) -> dict:
    """Clean a spoken audio clip or raw brain-dump into Markdown notes & Lock In checklist via Sarvam Dictate."""
    audio_bytes: Optional[bytes] = None
    filename: Optional[str] = None
    content_type: Optional[str] = None
    if file is not None:
        audio_bytes = file.file.read(MAX_UPLOAD_BYTES + 1)
        if len(audio_bytes) > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail="Audio clip exceeds 15 MB limit.")
        filename = file.filename
        content_type = file.content_type
    return dictate_brain_dump(
        audio_bytes=audio_bytes,
        filename=filename,
        content_type=content_type,
        raw_text=raw_text,
        language=language,
        style_rules=style_rules or None,
    )
