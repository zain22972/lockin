"""Bulbul TTS adapter — coach voice out (M2, planned. NOT live yet).

Product: Bulbul Text-to-Speech
Model:   bulbul:v4-flash
Docs:    https://docs.sarvam.ai

STATUS: planned for M2/M3. This module does not call Bulbul yet —
do not count it as product usage until `speak()` makes a real call.
"""

from typing import Dict, Any


def speak(text: str, speaker: str = "anusha") -> Dict[str, Any]:
    """Render coach roast/summary to audio via Bulbul bulbul:v4-flash.

    M2 TODO: call SarvamAI().text_to_speech.speak(...) per official
    docs and return {"audio_base64": ...} / audio bytes.
    """
    raise NotImplementedError("Bulbul TTS lands in M2/M3. Not live yet.")
