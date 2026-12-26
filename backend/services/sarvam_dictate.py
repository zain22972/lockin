"""Sarvam Dictate API (`POST https://api.sarvam.ai/v2/dictate`).

Turns messy spoken brain-dumps or lecture recordings (audio clip or raw voice transcript)
into crisp, filler-free Markdown notes, structured Lock In checklist steps, and a 1-click task.
"""

from __future__ import annotations

import json
import logging
import re
from typing import Any, Dict, List, Optional

import httpx

from backend.services.sarvam_auth import is_mock_mode, resolve_sarvam_api_key
from backend.services.sarvam_tts import bulbul_language_code

logger = logging.getLogger(__name__)

DICTATE_URL = "https://api.sarvam.ai/v2/dictate"
DICTATE_MODEL = "dictate-v1"

FILLER_RE = re.compile(
    r"\b(um+|uh+|erm+|like|you know|basically|actually|literally|sort of|kind of|i mean|so yeah|matlab|arre yaar)\b,?\s*",
    re.IGNORECASE,
)

DEFAULT_STYLE_RULES = (
    "Remove all filler words and false starts. Convert each distinct idea or action item "
    "into a crisp Markdown bullet point."
)

SAMPLE_BRAIN_DUMP = (
    "Um okay so basically I have my DBMS exam on Friday, uh, I need to revise BCNF normalization "
    "and like practice 5 SQL join queries, and also uh finish my project README before 10 PM."
)


def _clean_brain_dump_to_bullets(raw: str) -> Dict[str, Any]:
    """Deterministic cleanup: strip fillers, split clauses into clean Markdown bullets & steps."""
    text = raw.strip() or SAMPLE_BRAIN_DUMP
    corrections: List[Dict[str, str]] = []

    def _record_filler(match: re.Match[str]) -> str:
        heard = match.group(1)
        if len(corrections) < 6:
            corrections.append({"heard": heard, "wrote": "(removed filler)", "source": "style_rules"})
        return ""

    cleaned = FILLER_RE.sub(_record_filler, text)
    cleaned = re.sub(r"\s{2,}", " ", cleaned).strip(" ,;-")

    # Split into distinct thoughts/tasks on sentence boundaries or conjunctions
    raw_parts = re.split(r"(?:[.!?;\n]+|\band also\b|\band then\b|\bplus\b|\band\b(?=\s+(?:finish|revise|practice|make|cook|write|build|read|solve|clean|send|call)))", cleaned, flags=re.IGNORECASE)
    bullets: List[str] = []
    for part in raw_parts:
        item = part.strip(" ,;:-•*")
        if len(item) < 5:
            continue
        item = item[0].upper() + item[1:]
        if not item.endswith((".", "!", "?")):
            item += "."
        bullets.append(item)

    if not bullets:
        bullets = [cleaned[0].upper() + cleaned[1:] + ("." if not cleaned.endswith(".") else "")]

    markdown_lines = ["## Cleaned Brain-Dump Notes", ""]
    for b in bullets:
        markdown_lines.append(f"- {b}")

    checklist_steps = [b.rstrip(".") for b in bullets[:5]]
    suggested_task = checklist_steps[0][:120]

    return {
        "transcript": text,
        "clean_markdown": "\n".join(markdown_lines),
        "checklist_steps": checklist_steps,
        "suggested_task": suggested_task,
        "corrections": corrections,
    }


def dictate_brain_dump(
    audio_bytes: Optional[bytes] = None,
    filename: Optional[str] = None,
    content_type: Optional[str] = None,
    raw_text: Optional[str] = None,
    language: str = "hyderabadi",
    style_rules: Optional[str] = None,
) -> Dict[str, Any]:
    """Run Sarvam Dictate (`POST /v2/dictate`) for audio clips, with clean text fallback."""
    lang_code = bulbul_language_code(language)
    rules = (style_rules or DEFAULT_STYLE_RULES).strip()

    # Live Sarvam Dictate when an audio clip is provided and live key is configured
    if audio_bytes and not is_mock_mode():
        api_key = resolve_sarvam_api_key()
        if api_key:
            try:
                style_json = json.dumps({"preset": "clean", "rules": rules})
                files = {
                    "file": (
                        filename or "brain_dump.webm",
                        audio_bytes,
                        content_type or "audio/webm",
                    )
                }
                data = {
                    "language_code": lang_code,
                    "mode": "codemix",
                    "style": style_json,
                }
                with httpx.Client(timeout=30.0) as client:
                    resp = client.post(
                        DICTATE_URL,
                        headers={"api-subscription-key": api_key},
                        files=files,
                        data=data,
                    )
                    resp.raise_for_status()
                    payload = resp.json()
                    finished_text = str(payload.get("text") or "").strip()
                    heard = str(payload.get("transcript") or finished_text).strip()
                    parsed = _clean_brain_dump_to_bullets(finished_text or heard)
                    return {
                        "model": str(payload.get("model") or DICTATE_MODEL),
                        "endpoint": DICTATE_URL,
                        "language": language,
                        "language_code": str(payload.get("language_code") or lang_code),
                        "transcript": heard,
                        "clean_markdown": finished_text or parsed["clean_markdown"],
                        "checklist_steps": parsed["checklist_steps"],
                        "suggested_task": parsed["suggested_task"],
                        "corrections": payload.get("corrections") or [],
                        "degraded": payload.get("degraded"),
                        "source": "live",
                    }
            except Exception as exc:
                logger.warning("Sarvam Dictate live call failed, falling back to local cleaner: %s", exc)

    parsed = _clean_brain_dump_to_bullets(raw_text or "")
    return {
        "model": DICTATE_MODEL,
        "endpoint": DICTATE_URL,
        "language": language,
        "language_code": lang_code,
        "transcript": parsed["transcript"],
        "clean_markdown": parsed["clean_markdown"],
        "checklist_steps": parsed["checklist_steps"],
        "suggested_task": parsed["suggested_task"],
        "corrections": parsed["corrections"],
        "degraded": None,
        "source": "mock",
    }
