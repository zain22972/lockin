"""Saaras STT adapter — voice in (M2, planned. NOT live yet).

Product: Saaras Speech-to-Text
Model:   saaras:v4
Docs:    https://docs.sarvam.ai

STATUS: planned for M2 (Dec 26). This module does not call Saaras yet —
do not count it as product usage until `transcribe()` makes a real call.
"""

from typing import Dict, Any


def transcribe(audio_bytes: bytes, language_code: str = "en-IN") -> Dict[str, Any]:
    """Transcribe Hinglish/Hindi/English voice input via Saaras saaras:v4.

    M2 TODO: call SarvamAI().speech_to_text.transcribe(...) per official
    docs and return {"transcript": ..., "language": ...}.
    """
    raise NotImplementedError("Saaras STT lands in M2 (Dec 26). Not live yet.")
