"""Bulbul TTS adapter — coach voice out (Part 2, live).

Product: Bulbul Text-to-Speech
Model:   bulbul:v4-flash (default speaker shubh_enhi_ads; 200+ personas)
Docs:    https://docs.sarvam.ai

Mock mode: USE_MOCK_SARVAM=true (or missing key) returns a tiny silent WAV
as base64. Real calls have a 30s timeout and fall back to mock on any error.
"""

import base64
import struct
from typing import Any, Dict, Optional

from backend.bot import normalize_language
from backend.services.sarvam_auth import get_request_sarvam_key, is_mock_mode, resolve_sarvam_api_key

TIMEOUT_SECONDS = 30

# Official Bulbul v4 Flash persona speaker IDs (docs.sarvam.ai text-to-speech voices /
# best-practices): code-mixed _enhi_ for Hyderabadi & Hinglish, _hi_ for Hindi, _en_ for English.
SPEAKERS = {
    "male": {
        "hyderabadi": "sunny_enhi_customer",
        "hinglish": "sunny_enhi_customer",
        "hindi": "shubh_hi_customer",
        "english": "shubh_en_recovery",
        "kannada": "shubh_enhi_companion",
        "malayalam": "shubh_enhi_companion",
        "telugu": "shubh_enhi_companion",
    },
    "female": {
        "hyderabadi": "simran_enhi_customer",
        "hinglish": "simran_enhi_customer",
        "hindi": "aparna_hi_customer",
        "english": "aparna_en_companion",
        "kannada": "sanchita_en_companion",
        "malayalam": "sanchita_en_companion",
        "telugu": "sanchita_en_companion",
    },
}
VALID_SPEAKERS = frozenset(code for by_lang in SPEAKERS.values() for code in by_lang.values())
DEFAULT_SPEAKER = "shubh_enhi_ads"

BULBUL_LOCALES = {
    "hyderabadi": "hi-IN",
    "hinglish": "hi-IN",
    "hindi": "hi-IN",
    "english": "en-IN",
    "kannada": "kn-IN",
    "malayalam": "ml-IN",
    "telugu": "te-IN",
}

_client: Optional[Any] = None


def bulbul_language_code(language: Optional[str]) -> str:
    """Bulbul BCP-47 locale for all 7 supported LOCK IN languages."""
    return BULBUL_LOCALES.get(normalize_language(language), "hi-IN")


def speaker_for(character: Optional[str], language: Optional[str]) -> str:
    """Map bot gender + selected language to a documented Bulbul v4 Flash speaker."""
    who = "female" if character == "female" else "male"
    return SPEAKERS[who][normalize_language(language)]


def resolve_speaker(
    speaker: Optional[str], character: Optional[str] = None, language: Optional[str] = None
) -> str:
    """Explicit valid speaker wins; otherwise derive from bot gender + language."""
    if speaker and speaker in VALID_SPEAKERS:
        return speaker
    if speaker:
        raise ValueError(f"unknown Bulbul speaker: {speaker}")
    if character:
        return speaker_for(character, language)
    return DEFAULT_SPEAKER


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


def _tiny_wav_b64() -> str:
    """0.1s silent 16kHz mono WAV — mock payload so clients can always play something."""
    sample_rate = 16000
    data = b"\x00\x00" * 1600
    header = (
        b"RIFF"
        + struct.pack("<I", 36 + len(data))
        + b"WAVE"
        + b"fmt "
        + struct.pack("<IHHIIHH", 16, 1, 1, sample_rate, sample_rate * 2, 2, 16)
        + b"data"
        + struct.pack("<I", len(data))
    )
    return base64.b64encode(header + data).decode()


def speak(text: str, language_code: str = "en-IN", speaker: Optional[str] = None) -> Dict[str, Any]:
    """Render coach text to speech via Bulbul bulbul:v4-flash.

    Returns {"audio_base64": str, "source": "bulbul:v4-flash"|"mock"}.
    Never raises: real API failure falls back to mock.
    """
    if _use_mock():
        return {"audio_base64": _tiny_wav_b64(), "source": "mock", "language_code": language_code}
    try:
        kwargs: Dict[str, Any] = {
            "text": text,
            "language_code": language_code,
            "model": "bulbul:v4-flash",
        }
        if speaker:
            kwargs["speaker"] = speaker
        response = _get_client().text_to_speech.convert(**kwargs)
        audio = response.audios[0]
        if not audio:
            raise ValueError("empty audio")
        return {"audio_base64": audio, "source": "bulbul:v4-flash", "language_code": language_code}
    except Exception as exc:
        import logging

        logging.getLogger("lockin.sarvam").warning("Bulbul TTS failed: %s: %s", type(exc).__name__, str(exc)[:200])
        return {"audio_base64": _tiny_wav_b64(), "source": "mock", "language_code": language_code}
