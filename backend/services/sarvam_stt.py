"""Saaras STT adapter — voice in (Part 2, live).

Product: Saaras Speech-to-Text
Model:   saaras:v4 (default, recommended; supports Hinglish/Hindi/English auto-detect)
Docs:    https://docs.sarvam.ai

Mock mode: USE_MOCK_SARVAM=true (or missing key). Real calls have a 30s
timeout and fall back to mock on any error.
"""

from typing import Any, Dict, Optional

from backend.services.sarvam_auth import get_request_sarvam_key, is_mock_mode, resolve_sarvam_api_key

TIMEOUT_SECONDS = 30

MOCK_TRANSCRIPT = "I need to study RAG embeddings, I keep scrolling"

_client: Optional[Any] = None


def _use_mock() -> bool:
    return is_mock_mode()


def _get_client() -> Any:
    from sarvamai import SarvamAI

    req_key = get_request_sarvam_key()
    if req_key:
        return SarvamAI(api_subscription_key=req_key, timeout=TIMEOUT_SECONDS)
    global _client
    if _client is None:
        _client = SarvamAI(api_subscription_key=resolve_sarvam_api_key(), timeout=TIMEOUT_SECONDS)
    return _client


def transcribe(audio_bytes: bytes, filename: str = "audio.wav", language_code: str = "unknown") -> Dict[str, Any]:
    """Transcribe Hinglish/Hindi/English voice via Saaras saaras:v4.

    language_code "unknown" = auto-detect (supports code-mixed speech).
    Returns {"transcript": str, "source": "saaras:v4"|"mock"}.
    Never raises: real API failure falls back to mock.
    """
    if _use_mock():
        return {"transcript": MOCK_TRANSCRIPT, "source": "mock"}
    try:
        response = _get_client().speech_to_text.transcribe(
            file=(filename, audio_bytes, "audio/wav"),
            model="saaras:v4",
            language_code=language_code,
        )
        transcript = response.transcript.strip()
        if not transcript:
            raise ValueError("empty transcript")
        return {"transcript": transcript, "source": "saaras:v4"}
    except Exception as exc:
        import logging

        logging.getLogger("lockin.sarvam").warning("Saaras STT failed: %s: %s", type(exc).__name__, str(exc)[:200])
        return {"transcript": MOCK_TRANSCRIPT, "source": "mock"}
