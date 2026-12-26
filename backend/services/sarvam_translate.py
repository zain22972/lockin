"""Sarvam Mayura / Translate API (`POST https://api.sarvam.ai/translate`, `mayura:v1`).

Powers real-time cross-language Co-op Squad nudges and 1-click 7-language translation
for active Lock In plans, prep checklists, and Document AI study notes.
"""

from __future__ import annotations

import logging
from typing import Any, Dict, List

import httpx

from backend.services.sarvam_auth import is_mock_mode, resolve_sarvam_api_key
from backend.services.sarvam_tts import bulbul_language_code

logger = logging.getLogger(__name__)

TRANSLATE_URL = "https://api.sarvam.ai/translate"
TRANSLATE_MODEL = "mayura:v1"

# Authentic mock phrasebook for common Co-op Squad nudges & Lock In prompts across all 7 languages.
MOCK_PHRASES: Dict[str, Dict[str, str]] = {
    "lock in! 🔒": {
        "hyderabadi": "Lock in kar bhai! 🔒",
        "hinglish": "Lock in kar bro! 🔒",
        "hindi": "लॉक इन कर भाई! 🔒",
        "english": "Lock in! 🔒",
        "kannada": "ಈಗಲೇ ಲಾಕ್ ಇನ್ ಆಗು ಮಚ್ಚಾ! 🔒",
        "malayalam": "ഇപ്പോൾ തന്നെ ലോക്ക് ഇൻ ചെയ്യൂ മച്ചാനേ! 🔒",
        "telugu": "ఇప్పుడే లాక్ ఇన్ అవ్వు మావా! 🔒",
    },
    "phone down, step 1 now 📱": {
        "hyderabadi": "Phone rakh side mein, step 1 shuru kar abhi 📱",
        "hinglish": "Phone neeche rakh, step 1 abhi start kar 📱",
        "hindi": "फ़ोन नीचे रखो, स्टेप 1 अभी शुरू करो 📱",
        "english": "Phone down, step 1 now 📱",
        "kannada": "ಫೋನ್ ಕೆಳಗಿಟ್ಟು ಈಗಲೇ ಸ್ಟೆಪ್ 1 ಶುರು ಮಾಡು 📱",
        "malayalam": "ഫോൺ മാറ്റിവെച്ച് ഇപ്പോൾ തന്നെ സ്റ്റെപ്പ് 1 തുടങ്ങൂ 📱",
        "telugu": "ఫోన్ పక్కన పెట్టి ఇప్పుడే స్టెప్ 1 స్టార్ట్ చెయ్ 📱",
    },
    "we're actually cooking 🔥": {
        "hyderabadi": "Apan sach mein cook kar rahe hain bhai 🔥",
        "hinglish": "Hum sach mein cook kar rahe hain bro 🔥",
        "hindi": "हम सच में कमाल कर रहे हैं 🔥",
        "english": "We're actually cooking 🔥",
        "kannada": "ನಾವು ನಿಜವಾಗ್ಲೂ ಭರ್ಜರಿಯಾಗಿ ಮಾಡ್ತಿದ್ದೀವಿ 🔥",
        "malayalam": "നമ്മൾ ശരിക്കും അടിപൊളിയായി ചെയ്യുന്നുണ്ട് 🔥",
        "telugu": "మనం నిజంగా దుమ్ము రేపుతున్నాం 🔥",
    },
    "5 mins left — finish strong ⚡": {
        "hyderabadi": "Bas 5 minute bacha hai — jamke finish kar ⚡",
        "hinglish": "5 mins bache hain — strong finish kar ⚡",
        "hindi": "सिर्फ़ 5 मिनट बचे हैं — ज़ोरदार फ़िनिश करो ⚡",
        "english": "5 mins left — finish strong ⚡",
        "kannada": "ಇನ್ನು 5 ನಿಮಿಷ ಮಾತ್ರ — ಜೋರಾಗಿ ಮುಗಿಸು ⚡",
        "malayalam": "ഇനി 5 മിനിറ്റ് മാത്രം — ശക്തമായി പൂർത്തിയാക്കൂ ⚡",
        "telugu": "ఇంకా 5 నిమిషాలే — స్ట్రాంగ్‌గా ఫినిష్ చేయి ⚡",
    },
}

MOCK_PREFIX: Dict[str, str] = {
    "hyderabadi": "Bhai suno — ",
    "hinglish": "Bro — ",
    "hindi": "हिंदी अनुवाद: ",
    "english": "",
    "kannada": "ಕನ್ನಡ ಅನುವಾದ: ",
    "malayalam": "മലയാളം പരിഭാഷ: ",
    "telugu": "తెలుగు అనువాదం: ",
}


def _mock_translate_one(text: str, target_language: str) -> str:
    clean = text.strip()
    if not clean:
        return ""
    key = clean.lower()
    if key in MOCK_PHRASES and target_language in MOCK_PHRASES[key]:
        return MOCK_PHRASES[key][target_language]
    if target_language == "english":
        return clean
    prefix = MOCK_PREFIX.get(target_language, "")
    return f"{prefix}{clean}"


def translate_text(
    text: str,
    target_language: str,
    source_language: str = "auto",
    mode: str = "modern-colloquial",
) -> Dict[str, Any]:
    """Translate text via Sarvam Mayura (`POST /translate`) with zero-credit mock fallback."""
    clean = text.strip()[:1000]
    target_code = bulbul_language_code(target_language)
    source_code = "auto" if source_language == "auto" else bulbul_language_code(source_language)
    output_script = "roman" if target_language in ("hinglish", "hyderabadi") else None

    if not clean:
        return {
            "translated_text": "",
            "source_language_code": source_code,
            "target_language_code": target_code,
            "target_language": target_language,
            "model": TRANSLATE_MODEL,
            "endpoint": TRANSLATE_URL,
            "source": "mock",
        }

    if is_mock_mode():
        return {
            "translated_text": _mock_translate_one(clean, target_language),
            "source_language_code": source_code,
            "target_language_code": target_code,
            "target_language": target_language,
            "model": TRANSLATE_MODEL,
            "endpoint": TRANSLATE_URL,
            "source": "mock",
        }

    api_key = resolve_sarvam_api_key()
    if not api_key:
        return {
            "translated_text": _mock_translate_one(clean, target_language),
            "source_language_code": source_code,
            "target_language_code": target_code,
            "target_language": target_language,
            "model": TRANSLATE_MODEL,
            "endpoint": TRANSLATE_URL,
            "source": "mock",
        }

    payload: Dict[str, Any] = {
        "input": clean,
        "source_language_code": source_code,
        "target_language_code": target_code,
        "model": TRANSLATE_MODEL,
        "mode": mode if mode in ("formal", "modern-colloquial", "classic-colloquial", "code-mixed") else "modern-colloquial",
    }
    if output_script:
        payload["output_script"] = output_script

    try:
        with httpx.Client(timeout=15.0) as client:
            resp = client.post(
                TRANSLATE_URL,
                headers={"api-subscription-key": api_key, "Content-Type": "application/json"},
                json=payload,
            )
            resp.raise_for_status()
            data = resp.json()
            return {
                "translated_text": str(data.get("translated_text") or clean),
                "source_language_code": str(data.get("source_language_code") or source_code),
                "target_language_code": target_code,
                "target_language": target_language,
                "model": TRANSLATE_MODEL,
                "endpoint": TRANSLATE_URL,
                "request_id": data.get("request_id"),
                "source": "live",
            }
    except Exception as exc:
        logger.warning("Mayura translate failed, using fallback: %s", exc)
        return {
            "translated_text": _mock_translate_one(clean, target_language),
            "source_language_code": source_code,
            "target_language_code": target_code,
            "target_language": target_language,
            "model": TRANSLATE_MODEL,
            "endpoint": TRANSLATE_URL,
            "source": "mock",
        }


def translate_batch(
    texts: List[str],
    target_language: str,
    source_language: str = "auto",
    mode: str = "modern-colloquial",
) -> Dict[str, Any]:
    """Translate a list of strings (plan steps, prep items, or squad nudges)."""
    translated: List[str] = []
    sources: set[str] = set()
    for item in texts[:15]:
        res = translate_text(
            text=item,
            target_language=target_language,
            source_language=source_language,
            mode=mode,
        )
        translated.append(res["translated_text"])
        sources.add(res["source"])

    return {
        "translations": translated,
        "target_language": target_language,
        "target_language_code": bulbul_language_code(target_language),
        "model": TRANSLATE_MODEL,
        "endpoint": TRANSLATE_URL,
        "source": "live" if "live" in sources else "mock",
    }
