"""Sarvam Document AI (Sarvam Vision) skeleton adapter.

Official API reference (https://docs.sarvam.ai/doc-ai/getting-started/overview):
  - Auth header:    api-subscription-key: <SARVAM_API_KEY>
  - Default model:  sarvam-vision-v1
  - Parse job:      POST https://api.sarvam.ai/doc-ai/v1/job/parse  (multipart/form-data)
  - Job status:     GET  https://api.sarvam.ai/doc-ai/v1/job/{job_id}/status
  - Job results:    GET  https://api.sarvam.ai/doc-ai/v1/job/{job_id}/results
  - Download URL:   GET  https://api.sarvam.ai/doc-ai/v1/job/{job_id}/download-url

Status: SKELETON (mock-ready). Runs locally with USE_MOCK_SARVAM=true or when
SARVAM_API_KEY is unset; never raises on real HTTP errors and uses a 30s timeout.
"""

from __future__ import annotations

import logging
import os
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional

import httpx

logger = logging.getLogger(__name__)

SARVAM_DOC_AI_BASE = "https://api.sarvam.ai/doc-ai/v1"
DOC_AI_MODEL = "sarvam-vision-v1"
TIMEOUT_SECONDS = 30.0

OutputFormat = Literal["md", "html", "json"]
ContentType = Literal["printed", "handwritten", "mixed"]

SUPPORTED_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png", ".tif", ".tiff", ".docx", ".zip"}
VALID_OUTPUT_FORMATS = {"md", "html", "json"}
VALID_CONTENT_TYPES = {"printed", "handwritten", "mixed"}

# Bounded in-memory store for mock/skeleton jobs so submit -> status -> results works end-to-end.
_MOCK_JOBS: Dict[str, Dict[str, Any]] = {}
_MAX_MOCK_JOBS = 100


def _use_mock() -> bool:
    flag = (os.environ.get("USE_MOCK_SARVAM") or "").strip().lower()
    if flag in {"1", "true", "yes"}:
        return True
    return not bool((os.environ.get("SARVAM_API_KEY") or "").strip())


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _clean_stem(filename: str) -> str:
    stem = Path(filename or "study-notes.pdf").stem
    cleaned = re.sub(r"[_\-]+", " ", stem).strip()
    return cleaned or "Study Notes"


def _remember_mock_job(job_id: str, record: Dict[str, Any]) -> None:
    if len(_MOCK_JOBS) >= _MAX_MOCK_JOBS:
        oldest = next(iter(_MOCK_JOBS))
        _MOCK_JOBS.pop(oldest, None)
    _MOCK_JOBS[job_id] = record


def _build_mock_parsed_document(filename: str, language: str, content_type: ContentType) -> Dict[str, Any]:
    topic = _clean_stem(filename)
    blocks = [
        {
            "block_id": "blk-1",
            "label": "section_header",
            "text": f"{topic} — Core Concepts & Revision Checklist",
            "reading_order": 1,
        },
        {
            "block_id": "blk-2",
            "label": "paragraph",
            "text": (
                f"Parsed from {filename} ({content_type}, {language}) using the "
                f"Sarvam Document AI skeleton ({DOC_AI_MODEL}). Break this chapter into "
                "one 10-minute active recall pass and three exam-style questions."
            ),
            "reading_order": 2,
        },
        {
            "block_id": "blk-3",
            "label": "list_item",
            "text": f"1. Summarize key definitions from {topic} in 5 crisp bullet points.",
            "reading_order": 3,
        },
        {
            "block_id": "blk-4",
            "label": "list_item",
            "text": f"2. Work through two practice problems without peeking at solutions.",
            "reading_order": 4,
        },
        {
            "block_id": "blk-5",
            "label": "list_item",
            "text": f"3. Run a 2-minute Teach Back explaining {topic} from memory.",
            "reading_order": 5,
        },
    ]

    markdown = "\n\n".join(
        [
            f"# {blocks[0]['text']}",
            blocks[1]["text"],
            "\n".join(b["text"] for b in blocks[2:]),
        ]
    )
    suggested_task = f"Study {topic} notes and complete the 3 key sections without scrolling"

    return {
        "markdown": markdown,
        "blocks": blocks,
        "suggested_task": suggested_task,
        "pages": 1,
    }


def submit_parse_job(
    file_bytes: bytes,
    filename: str = "study-notes.pdf",
    *,
    language: str = "en-IN",
    output_format: OutputFormat = "md",
    content_type: ContentType = "mixed",
    mime_type: str = "application/pdf",
    idempotency_key: Optional[str] = None,
) -> Dict[str, Any]:
    """Submit a document to Sarvam Document AI Parse (`POST /doc-ai/v1/job/parse`).

    Never raises on upstream failure; falls back to a deterministic mock job record.
    """
    fmt: OutputFormat = output_format if output_format in VALID_OUTPUT_FORMATS else "md"
    ctype: ContentType = content_type if content_type in VALID_CONTENT_TYPES else "mixed"
    lang = (language or "indic").strip() or "indic"
    safe_name = Path(filename or "study-notes.pdf").name

    if not _use_mock() and file_bytes:
        api_key = os.environ.get("SARVAM_API_KEY", "").strip()
        headers = {"api-subscription-key": api_key}
        if idempotency_key:
            headers["Idempotency-Key"] = idempotency_key
        data = {
            "language": lang,
            "output_format": fmt,
            "content_type": ctype,
            "model": DOC_AI_MODEL,
        }
        files = [("file", (safe_name, file_bytes, mime_type or "application/octet-stream"))]
        try:
            with httpx.Client(timeout=TIMEOUT_SECONDS) as client:
                resp = client.post(
                    f"{SARVAM_DOC_AI_BASE}/job/parse",
                    headers=headers,
                    data=data,
                    files=files,
                )
            if resp.status_code in (200, 201):
                body = resp.json()
                return {
                    "job_id": body.get("job_id", ""),
                    "run_id": body.get("run_id"),
                    "status": body.get("status", "pending"),
                    "filename": safe_name,
                    "language": lang,
                    "output_format": fmt,
                    "content_type": ctype,
                    "model": DOC_AI_MODEL,
                    "endpoint": f"{SARVAM_DOC_AI_BASE}/job/parse",
                    "source": DOC_AI_MODEL,
                    "skeleton": True,
                }
            logger.warning("Sarvam Document AI parse returned HTTP %s; falling back to mock", resp.status_code)
        except Exception as exc:
            logger.warning("Sarvam Document AI parse failed (%s); falling back to mock", exc)

    job_id = f"docai_mock_{uuid.uuid4().hex[:10]}"
    run_id = f"run_{uuid.uuid4().hex[:8]}"
    now = _utc_now_iso()
    parsed = _build_mock_parsed_document(safe_name, lang, ctype)
    record = {
        "job_id": job_id,
        "run_id": run_id,
        "status": "completed",
        "filename": safe_name,
        "size_bytes": len(file_bytes),
        "language": lang,
        "output_format": fmt,
        "content_type": ctype,
        "model": DOC_AI_MODEL,
        "created_at": now,
        "updated_at": now,
        "parsed": parsed,
    }
    _remember_mock_job(job_id, record)
    return {
        "job_id": job_id,
        "run_id": run_id,
        "status": "pending",
        "filename": safe_name,
        "language": lang,
        "output_format": fmt,
        "content_type": ctype,
        "model": DOC_AI_MODEL,
        "endpoint": f"{SARVAM_DOC_AI_BASE}/job/parse",
        "source": "mock",
        "skeleton": True,
    }


def get_job_status(job_id: str) -> Dict[str, Any]:
    """Poll job status (`GET /doc-ai/v1/job/{job_id}/status`)."""
    if job_id in _MOCK_JOBS:
        rec = _MOCK_JOBS[job_id]
        return {
            "job_id": job_id,
            "status": rec["status"],
            "pipeline": "parse",
            "model": DOC_AI_MODEL,
            "created_at": rec["created_at"],
            "updated_at": rec["updated_at"],
            "usage": {"pages_processed": rec["parsed"]["pages"]},
            "documents": [{"filename": rec["filename"], "status": "completed"}],
            "source": "mock",
            "skeleton": True,
        }

    if not _use_mock() and not job_id.startswith("docai_mock_"):
        api_key = os.environ.get("SARVAM_API_KEY", "").strip()
        try:
            with httpx.Client(timeout=TIMEOUT_SECONDS) as client:
                resp = client.get(
                    f"{SARVAM_DOC_AI_BASE}/job/{job_id}/status",
                    headers={"api-subscription-key": api_key},
                )
            if resp.status_code == 200:
                body = resp.json()
                return {
                    "job_id": body.get("job_id", job_id),
                    "status": body.get("status", "pending"),
                    "pipeline": body.get("pipeline", "parse"),
                    "model": DOC_AI_MODEL,
                    "created_at": body.get("created_at"),
                    "updated_at": body.get("updated_at"),
                    "usage": body.get("usage") or {},
                    "documents": body.get("documents") or [],
                    "source": DOC_AI_MODEL,
                    "skeleton": True,
                }
            logger.warning("Sarvam Document AI status returned HTTP %s", resp.status_code)
        except Exception as exc:
            logger.warning("Sarvam Document AI status failed (%s)", exc)

    now = _utc_now_iso()
    return {
        "job_id": job_id,
        "status": "completed",
        "pipeline": "parse",
        "model": DOC_AI_MODEL,
        "created_at": now,
        "updated_at": now,
        "usage": {"pages_processed": 1},
        "documents": [{"filename": "study-notes.pdf", "status": "completed"}],
        "source": "mock",
        "skeleton": True,
    }


def get_job_results(job_id: str, output_format: OutputFormat = "md") -> Dict[str, Any]:
    """Retrieve parsed results (`GET /doc-ai/v1/job/{job_id}/results`) and derive a LOCK IN task prompt."""
    fmt: OutputFormat = output_format if output_format in VALID_OUTPUT_FORMATS else "md"

    if job_id in _MOCK_JOBS:
        rec = _MOCK_JOBS[job_id]
        parsed = rec["parsed"]
        return {
            "job_id": job_id,
            "status": "completed",
            "type": "digitise",
            "output_format": fmt,
            "model": DOC_AI_MODEL,
            "filename": rec["filename"],
            "markdown": parsed["markdown"],
            "blocks": parsed["blocks"],
            "suggested_task": parsed["suggested_task"],
            "source": "mock",
            "skeleton": True,
        }

    if not _use_mock() and not job_id.startswith("docai_mock_"):
        api_key = os.environ.get("SARVAM_API_KEY", "").strip()
        try:
            with httpx.Client(timeout=TIMEOUT_SECONDS) as client:
                resp = client.get(
                    f"{SARVAM_DOC_AI_BASE}/job/{job_id}/results",
                    headers={"api-subscription-key": api_key},
                    params={"format": fmt},
                )
            if resp.status_code == 200:
                body = resp.json() if "application/json" in resp.headers.get("content-type", "") else {}
                docs = body.get("documents") or []
                extracted_blocks: List[Dict[str, Any]] = []
                for doc in docs:
                    for page in doc.get("pages") or []:
                        for block in page.get("blocks") or []:
                            if block.get("text"):
                                extracted_blocks.append(block)
                markdown = (
                    resp.text
                    if not body
                    else "\n\n".join(str(b.get("text", "")) for b in extracted_blocks[:20])
                )
                first_heading = extracted_blocks[0]["text"][:90] if extracted_blocks else "uploaded document"
                return {
                    "job_id": job_id,
                    "status": "completed",
                    "type": body.get("type", "digitise"),
                    "output_format": fmt,
                    "model": DOC_AI_MODEL,
                    "filename": docs[0].get("filename", "document") if docs else "document",
                    "markdown": markdown,
                    "blocks": extracted_blocks[:25],
                    "suggested_task": f"Study {first_heading} and finish 3 concrete revision steps",
                    "source": DOC_AI_MODEL,
                    "skeleton": True,
                }
            logger.warning("Sarvam Document AI results returned HTTP %s", resp.status_code)
        except Exception as exc:
            logger.warning("Sarvam Document AI results failed (%s)", exc)

    fallback = _build_mock_parsed_document("study-notes.pdf", "en-IN", "mixed")
    return {
        "job_id": job_id,
        "status": "completed",
        "type": "digitise",
        "output_format": fmt,
        "model": DOC_AI_MODEL,
        "filename": "study-notes.pdf",
        "markdown": fallback["markdown"],
        "blocks": fallback["blocks"],
        "suggested_task": fallback["suggested_task"],
        "source": "mock",
        "skeleton": True,
    }
