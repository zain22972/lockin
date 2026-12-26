"""Sarvam Document AI (Sarvam Vision) adapter with pure-Python local extraction fallback.

Official API reference (https://docs.sarvam.ai/doc-ai/getting-started/overview):
  - Auth header:    api-subscription-key: <SARVAM_API_KEY>
  - Default model:  sarvam-vision-v1
  - Parse job:      POST https://api.sarvam.ai/doc-ai/v1/job/parse  (multipart/form-data)
  - Job status:     GET  https://api.sarvam.ai/doc-ai/v1/job/{job_id}/status
  - Job results:    GET  https://api.sarvam.ai/doc-ai/v1/job/{job_id}/results

Works reliably both with live `SARVAM_API_KEY` / BYOK and in zero-credit / serverless
deployments (Vercel, Railway, local) by extracting real text from uploaded PDF, DOCX,
TXT, MD, CSV, HTML, and JSON files and returning parsed content inline in `POST /doc-ai/parse`.
"""

from __future__ import annotations

import io
import logging
import re
import subprocess
import tempfile
import uuid
import xml.etree.ElementTree as ET
import zipfile
import zlib
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional

import httpx

from backend.services.sarvam_auth import is_mock_mode, resolve_sarvam_api_key

logger = logging.getLogger(__name__)

SARVAM_DOC_AI_BASE = "https://api.sarvam.ai/doc-ai/v1"
DOC_AI_MODEL = "sarvam-vision-v1"
TIMEOUT_SECONDS = 30.0

OutputFormat = Literal["md", "html", "json"]
ContentType = Literal["printed", "handwritten", "mixed"]

SUPPORTED_EXTENSIONS = {
    ".pdf", ".jpg", ".jpeg", ".png", ".tif", ".tiff",
    ".docx", ".zip", ".txt", ".md", ".csv", ".json", ".html", ".htm", ".rtf",
}
VALID_OUTPUT_FORMATS = {"md", "html", "json"}
VALID_CONTENT_TYPES = {"printed", "handwritten", "mixed"}

# Bounded in-memory store for /status and /results follow-up calls.
_MOCK_JOBS: Dict[str, Dict[str, Any]] = {}
_MAX_MOCK_JOBS = 100


def _use_mock() -> bool:
    return is_mock_mode()


def _extract_pdf_pure_python(file_bytes: bytes) -> str:
    """Extract text from PDF bytes using pypdf first, then pdftotext, then raw stream fallback."""
    # 1. Pure-Python pypdf (works on Vercel serverless & every OS without system binaries)
    try:
        from pypdf import PdfReader  # type: ignore

        reader = PdfReader(io.BytesIO(file_bytes))
        pages_text: List[str] = []
        for page in reader.pages[:25]:
            txt = (page.extract_text() or "").strip()
            if txt:
                pages_text.append(txt)
        joined = "\n\n".join(pages_text).strip()
        if joined:
            return joined
    except Exception as exc:
        logger.debug("pypdf extraction skipped: %s", exc)

    # 2. System pdftotext (poppler-utils) if installed
    try:
        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=True) as tmp:
            tmp.write(file_bytes)
            tmp.flush()
            proc = subprocess.run(
                ["pdftotext", "-layout", tmp.name, "-"],
                capture_output=True,
                text=True,
                timeout=6,
                check=False,
            )
            if proc.returncode == 0 and proc.stdout.strip():
                return proc.stdout.strip()
    except Exception as exc:
        logger.debug("pdftotext skipped: %s", exc)

    # 3. Minimal zero-dependency PDF FlateDecode stream text fallback
    try:
        chunks: List[str] = []
        for match in re.finditer(rb"stream\r?\n(.*?)\r?\nendstream", file_bytes, re.DOTALL):
            raw_stream = match.group(1)
            try:
                decoded = zlib.decompress(raw_stream).decode("latin-1", errors="ignore")
            except Exception:
                decoded = raw_stream.decode("latin-1", errors="ignore")
            for paren in re.findall(r"\(([^()]{3,200})\)\s*Tj", decoded):
                clean = paren.replace(r"\(", "(").replace(r"\)", ")").strip()
                if any(ch.isalnum() for ch in clean):
                    chunks.append(clean)
        if chunks:
            return "\n".join(chunks[:200]).strip()
    except Exception as exc:
        logger.debug("raw PDF stream fallback skipped: %s", exc)

    return ""


def _extract_local_text(file_bytes: bytes, filename: str) -> str:
    """Extract real text from uploaded TXT/MD/CSV/JSON/HTML/DOCX/PDF files."""
    if not file_bytes:
        return ""
    ext = Path(filename or "").suffix.lower()
    try:
        if ext in {".txt", ".md", ".csv", ".json", ".rtf"}:
            return file_bytes.decode("utf-8", errors="ignore").strip()
        if ext in {".html", ".htm"}:
            raw_html = file_bytes.decode("utf-8", errors="ignore")
            stripped = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", raw_html, flags=re.I | re.S)
            stripped = re.sub(r"<[^>]+>", "\n", stripped)
            return re.sub(r"\n{2,}", "\n", stripped).strip()
        if ext == ".docx":
            with zipfile.ZipFile(io.BytesIO(file_bytes)) as zf:
                if "word/document.xml" in zf.namelist():
                    root = ET.fromstring(zf.read("word/document.xml"))
                    paras = []
                    for p in root.iter():
                        if p.tag.endswith("}p"):
                            txt = "".join(t.text or "" for t in p.iter() if t.tag.endswith("}t")).strip()
                            if txt:
                                paras.append(txt)
                    return "\n".join(paras).strip()
        if ext == ".pdf":
            return _extract_pdf_pure_python(file_bytes)
    except Exception as exc:
        logger.debug("Local doc extract skipped for %s: %s", filename, exc)
    return ""


def _derive_checklist_steps(heading: str, lines: List[str]) -> List[str]:
    """Build 3–5 concrete Lock In checklist steps directly from the document's extracted lines."""
    candidates: List[str] = []
    for ln in lines[1:25]:
        cleaned = re.sub(r"^[\-\*\u2022\d\.\)\s]+", "", ln).strip()
        if 14 <= len(cleaned) <= 130:
            candidates.append(cleaned)
        if len(candidates) >= 4:
            break
    if len(candidates) >= 3:
        return [f"Review & apply: {c}" for c in candidates[:4]]
    return [
        f"Read and highlight the core points of {heading[:60]}",
        f"Write 5 active-recall bullet notes from {heading[:60]} without peeking",
        f"Complete a 2-minute Teach Back explaining {heading[:60]} in your own words",
    ]


def _build_local_extracted_document(filename: str, text: str) -> Dict[str, Any]:
    lines = [re.sub(r"\s+", " ", ln).strip() for ln in text.splitlines() if ln.strip()]
    topic = _clean_stem(filename)
    heading = lines[0][:100] if lines else topic
    preview_lines = lines[:40]
    blocks = [
        {
            "block_id": f"blk-{idx + 1}",
            "label": "section_header" if idx == 0 else ("list_item" if re.match(r"^(\d+[\.\)]|[-*•])", line) else "paragraph"),
            "text": line[:320],
            "reading_order": idx + 1,
        }
        for idx, line in enumerate(preview_lines)
    ]
    body_lines = preview_lines[1:] if len(preview_lines) > 1 else preview_lines
    markdown = f"# {heading}\n\n" + "\n\n".join(body_lines)
    if len(lines) > 40:
        markdown += f"\n\n*(+{len(lines) - 40} more lines extracted from {filename})*"
    checklist_steps = _derive_checklist_steps(heading, lines)
    suggested_task = f"Study {heading} from {filename} and finish {len(checklist_steps)} active-recall steps"
    word_count = len(re.findall(r"\S+", text))
    return {
        "markdown": markdown[:6000],
        "blocks": blocks,
        "checklist_steps": checklist_steps,
        "suggested_task": suggested_task[:180],
        "pages": max(1, len(text) // 2500 + 1),
        "word_count": word_count,
        "char_count": len(text),
    }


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
                f"Sample study syllabus for {filename} ({content_type}, {language}). "
                "Upload any PDF, DOCX, TXT, MD, CSV, or HTML file above (or paste text) to extract and view "
                "your actual document content directly."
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
            "text": "2. Work through two practice problems without peeking at solutions.",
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
    checklist_steps = [
        f"Summarize key definitions from {topic} in 5 crisp bullet points",
        "Work through two practice problems without peeking at solutions",
        f"Run a 2-minute Teach Back explaining {topic} from memory",
    ]
    suggested_task = f"Study {topic} notes and complete the 3 key sections without scrolling"

    return {
        "markdown": markdown,
        "blocks": blocks,
        "checklist_steps": checklist_steps,
        "suggested_task": suggested_task,
        "pages": 1,
        "word_count": len(markdown.split()),
        "char_count": len(markdown),
    }


def submit_parse_job(
    file_bytes: bytes,
    filename: str = "study-notes.pdf",
    *,
    pasted_text: str = "",
    language: str = "en-IN",
    output_format: OutputFormat = "md",
    content_type: ContentType = "mixed",
    mime_type: str = "application/pdf",
    idempotency_key: Optional[str] = None,
) -> Dict[str, Any]:
    """Submit a document to Sarvam Document AI Parse and extract real content immediately."""
    fmt: OutputFormat = output_format if output_format in VALID_OUTPUT_FORMATS else "md"
    ctype: ContentType = content_type if content_type in VALID_CONTENT_TYPES else "mixed"
    lang = (language or "indic").strip() or "indic"
    safe_name = Path(filename or "study-notes.pdf").name

    # Always run fast local extraction too so stateless/serverless deployments and immediate previews work.
    extracted_text = (pasted_text or "").strip() or _extract_local_text(file_bytes, safe_name)
    local_parsed = (
        _build_local_extracted_document(safe_name, extracted_text)
        if extracted_text
        else _build_mock_parsed_document(safe_name, lang, ctype)
    )
    local_source = "local-extract" if extracted_text else "mock"

    if not _use_mock() and file_bytes:
        api_key = resolve_sarvam_api_key()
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
                job_id = body.get("job_id", "")
                return {
                    "job_id": job_id,
                    "run_id": body.get("run_id"),
                    "status": body.get("status", "pending"),
                    "filename": safe_name,
                    "language": lang,
                    "output_format": fmt,
                    "content_type": ctype,
                    "model": DOC_AI_MODEL,
                    "endpoint": f"{SARVAM_DOC_AI_BASE}/job/parse",
                    "source": DOC_AI_MODEL,
                    "skeleton": False,
                    "markdown": local_parsed["markdown"],
                    "blocks": local_parsed["blocks"],
                    "checklist_steps": local_parsed["checklist_steps"],
                    "suggested_task": local_parsed["suggested_task"],
                    "pages": local_parsed["pages"],
                    "word_count": local_parsed["word_count"],
                }
            logger.warning("Sarvam Document AI parse returned HTTP %s; using local extract", resp.status_code)
        except Exception as exc:
            logger.warning("Sarvam Document AI parse failed (%s); using local extract", exc)

    job_id = f"docai_mock_{uuid.uuid4().hex[:10]}"
    run_id = f"run_{uuid.uuid4().hex[:8]}"
    now = _utc_now_iso()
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
        "parsed": local_parsed,
        "source": local_source,
    }
    _remember_mock_job(job_id, record)
    return {
        "job_id": job_id,
        "run_id": run_id,
        "status": "completed" if extracted_text else "pending",
        "filename": safe_name,
        "language": lang,
        "output_format": fmt,
        "content_type": ctype,
        "model": DOC_AI_MODEL,
        "endpoint": f"{SARVAM_DOC_AI_BASE}/job/parse",
        "source": local_source,
        "skeleton": not bool(extracted_text),
        "markdown": local_parsed["markdown"],
        "blocks": local_parsed["blocks"],
        "checklist_steps": local_parsed["checklist_steps"],
        "suggested_task": local_parsed["suggested_task"],
        "pages": local_parsed["pages"],
        "word_count": local_parsed["word_count"],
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
            "source": rec.get("source", "mock"),
            "skeleton": rec.get("source") == "mock",
        }

    if not _use_mock() and not job_id.startswith("docai_mock_"):
        api_key = resolve_sarvam_api_key()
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
                    "skeleton": False,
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
            "checklist_steps": parsed.get("checklist_steps") or [],
            "suggested_task": parsed["suggested_task"],
            "pages": parsed.get("pages", 1),
            "word_count": parsed.get("word_count", 0),
            "source": rec.get("source", "mock"),
            "skeleton": rec.get("source") == "mock",
        }

    if not _use_mock() and not job_id.startswith("docai_mock_"):
        api_key = resolve_sarvam_api_key()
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
                    else "\n\n".join(str(b.get("text", "")) for b in extracted_blocks[:40])
                )
                first_heading = extracted_blocks[0]["text"][:90] if extracted_blocks else "uploaded document"
                lines = [str(b.get("text", "")) for b in extracted_blocks]
                return {
                    "job_id": job_id,
                    "status": "completed",
                    "type": body.get("type", "digitise"),
                    "output_format": fmt,
                    "model": DOC_AI_MODEL,
                    "filename": docs[0].get("filename", "document") if docs else "document",
                    "markdown": markdown,
                    "blocks": extracted_blocks[:40],
                    "checklist_steps": _derive_checklist_steps(first_heading, lines),
                    "suggested_task": f"Study {first_heading} and finish 3 concrete revision steps",
                    "pages": max(1, len(docs)),
                    "word_count": len(markdown.split()),
                    "source": DOC_AI_MODEL,
                    "skeleton": False,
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
        "checklist_steps": fallback["checklist_steps"],
        "suggested_task": fallback["suggested_task"],
        "pages": fallback["pages"],
        "word_count": fallback["word_count"],
        "source": "mock",
        "skeleton": True,
    }
