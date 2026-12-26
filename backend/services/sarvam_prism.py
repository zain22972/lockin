"""Sarvam Prism Decisions API (`POST https://api.sarvam.ai/v2/systemone`, `sarvam-prism`).

Zero-output-token calibrated probability engine used in LOCK IN for:
1. Multilingual Teach Back mastery grading (score 0-100%)
2. Procrastination / Excuse detection across all 7 languages (noul yes/no)
3. Card-rarity drop boost recommendation (choice: standard | rare_boost | epic_boost)
"""

from __future__ import annotations

import logging
import re
from typing import Any, Dict, List, Optional

import httpx

from backend.services.sarvam_auth import is_mock_mode, resolve_sarvam_api_key

logger = logging.getLogger(__name__)

PRISM_URL = "https://api.sarvam.ai/v2/systemone"
PRISM_MODEL = "sarvam-prism"

EXCUSE_PATTERNS = re.compile(
    r"\b("
    r"later|tomorrow|tired|bored|busy|scroll|scrolling|reels|instagram|youtube|netflix|"
    r"not now|maybe|skip|procrastinat\w*|5 more min\w*|after lunch|tonight|kal|baad mein|"
    r"thoda der|kal karta|nakko|man nahi"
    r")\b|"
    r"(ನಾಳೆ|ಆಮೇಲೆ|ಸುಸ್ತು|ಬೇಸರ|നാളെ|പിന്നെ|ക്ഷീണം|రేపు|తర్వాత|అలసట|कल|बाद में)",
    re.IGNORECASE,
)

STOP_WORDS = {
    "the", "and", "for", "with", "that", "this", "from", "into", "your", "have", "about",
    "just", "will", "then", "they", "them", "what", "when", "where", "make", "study", "task",
}


def _extract_keywords(text: str) -> set[str]:
    tokens = re.findall(r"[A-Za-z\u0900-\u097F\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F]{3,}", text.lower())
    return {t for t in tokens if t not in STOP_WORDS}


def _heuristic_prism(
    task: str,
    steps: List[str],
    user_text: str,
    language: str,
    mode: str,
) -> Dict[str, Any]:
    clean = user_text.strip()
    words = [w for w in re.split(r"\s+", clean) if w]
    word_count = len(words)
    char_count = len(clean)

    excuse_hits = len(EXCUSE_PATTERNS.findall(clean))
    excuse_prob = min(0.96, round(0.08 + excuse_hits * 0.34, 3))
    if word_count <= 3 and excuse_hits > 0:
        excuse_prob = max(excuse_prob, 0.84)

    ref_keywords = _extract_keywords(f"{task} {' '.join(steps)}")
    user_keywords = _extract_keywords(clean)
    overlap = len(ref_keywords & user_keywords)

    # Calibrated mastery probability based on depth, length, conceptual overlap, and non-excuse
    length_score = min(1.0, word_count / 16.0) * 0.42 + min(1.0, char_count / 90.0) * 0.18
    overlap_score = min(1.0, overlap / max(1, min(4, len(ref_keywords)))) * 0.32 if ref_keywords else 0.24
    # Explanatory connectors (because, means, so, works by, etc. or native script depth)
    has_reasoning = bool(
        re.search(
            r"\b(because|means|works|stores|converts|steps?|first|then|so that|helps|uses|kyunki|matlab)\b|"
            r"[\u0900-\u097F\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F]{12,}",
            clean,
            re.IGNORECASE,
        )
    )
    reasoning_bonus = 0.14 if has_reasoning else 0.0
    penalty = 0.45 if excuse_prob >= 0.6 else 0.0

    mastery_prob = round(max(0.05, min(0.98, length_score + overlap_score + reasoning_bonus - penalty)), 3)
    if word_count < 4 or char_count < 18:
        mastery_prob = min(mastery_prob, 0.28)

    passed = mastery_prob >= 0.62 and excuse_prob < 0.65

    if mastery_prob >= 0.84 and excuse_prob < 0.25:
        card_boost = "epic_boost"
        boost_probs = {"standard": 0.08, "rare_boost": 0.24, "epic_boost": 0.68}
    elif mastery_prob >= 0.62:
        card_boost = "rare_boost"
        boost_probs = {"standard": 0.22, "rare_boost": 0.61, "epic_boost": 0.17}
    else:
        card_boost = "standard"
        boost_probs = {"standard": 0.78, "rare_boost": 0.17, "epic_boost": 0.05}

    if mode == "excuse":
        reason = (
            f"Excuse probability {int(excuse_prob * 100)}% — caught stalling before step 1."
            if excuse_prob >= 0.5
            else f"Low excuse probability ({int(excuse_prob * 100)}%) — genuine Lock In intent."
        )
    elif passed:
        if card_boost == "epic_boost":
            reason = (
                f"Feynman-level clarity ({int(mastery_prob * 100)}% mastery)! "
                "Sarvam Prism armed an Epic Card-Rarity Boost."
            )
        else:
            reason = (
                f"Solid explanation ({int(mastery_prob * 100)}% mastery). "
                "Teach Back cleared with Rare Boost."
            )
    elif excuse_prob >= 0.6:
        reason = (
            f"Sounds like an excuse ({int(excuse_prob * 100)}% excuse probability). "
            "Explain the actual concept in 2+ real sentences."
        )
    else:
        reason = (
            f"Too surface-level ({int(mastery_prob * 100)}% mastery). "
            "Connect your explanation to the core concept or step you completed."
        )

    return {
        "model": PRISM_MODEL,
        "endpoint": PRISM_URL,
        "language": language,
        "mode": mode,
        "pass_teach_back": passed,
        "mastery_prob": mastery_prob,
        "mastery_pct": int(round(mastery_prob * 100)),
        "excuse_prob": excuse_prob,
        "excuse_detected": excuse_prob >= 0.55,
        "card_boost": card_boost,
        "boost_probabilities": boost_probs,
        "reason": reason,
        "source": "mock",
    }


def _parse_live_prism(data: Dict[str, Any], fallback: Dict[str, Any]) -> Dict[str, Any]:
    """Parse Sarvam Prism /v2/systemone calibrated decision probabilities."""
    answers = data.get("answers") or data.get("results") or []
    by_id: Dict[str, Any] = {}
    if isinstance(answers, list):
        for item in answers:
            if isinstance(item, dict) and item.get("id"):
                by_id[str(item["id"])] = item
    elif isinstance(answers, dict):
        by_id = answers

    if not by_id:
        return fallback

    out = dict(fallback)
    out["source"] = "live"

    exc = by_id.get("excuse_detected")
    if isinstance(exc, dict):
        yes_p = exc.get("yes") or exc.get("probability") or exc.get("probabilities", {}).get("yes")
        if isinstance(yes_p, (int, float)):
            out["excuse_prob"] = round(float(yes_p), 3)
            out["excuse_detected"] = out["excuse_prob"] >= 0.55

    mast = by_id.get("mastery_score")
    if isinstance(mast, dict):
        expected = mast.get("expected_score") or mast.get("score") or mast.get("expected")
        if isinstance(expected, (int, float)):
            val = float(expected)
            # Normalize 1-5 or 0-4 scale into 0.0-1.0
            norm = val / 5.0 if val > 1.0 else val
            out["mastery_prob"] = round(max(0.0, min(1.0, norm)), 3)
            out["mastery_pct"] = int(round(out["mastery_prob"] * 100))

    boost = by_id.get("card_boost")
    if isinstance(boost, dict):
        probs = boost.get("probabilities") or boost.get("choices")
        if isinstance(probs, dict) and probs:
            clean_probs = {str(k): round(float(v), 3) for k, v in probs.items() if isinstance(v, (int, float))}
            if clean_probs:
                out["boost_probabilities"] = clean_probs
                out["card_boost"] = max(clean_probs, key=lambda k: clean_probs[k])

    out["pass_teach_back"] = out["mastery_prob"] >= 0.62 and not out["excuse_detected"]
    return out


def judge_with_prism(
    task: str,
    steps: List[str],
    user_text: str,
    language: str = "hyderabadi",
    mode: str = "teach_back",
) -> Dict[str, Any]:
    """Run Sarvam Prism calibrated probability judgment with deterministic fallback."""
    fallback = _heuristic_prism(task=task, steps=steps, user_text=user_text, language=language, mode=mode)
    if is_mock_mode():
        return fallback

    api_key = resolve_sarvam_api_key()
    if not api_key:
        return fallback

    payload = {
        "model": PRISM_MODEL,
        "state": {
            "task": task[:300],
            "steps": steps[:5],
            "user_response": user_text[:800],
            "language": language,
            "mode": mode,
        },
        "questions": [
            {
                "id": "excuse_detected",
                "text": "Is the user making a procrastination excuse, stalling, or avoiding the task?",
                "type": "noul",
            },
            {
                "id": "mastery_score",
                "text": "How deeply and accurately did the user explain the task in their own words?",
                "type": "score",
                "criteria": ["off-topic", "surface", "solid", "deep", "feynman-level"],
            },
            {
                "id": "card_boost",
                "text": "What collectible card rarity boost does this response deserve?",
                "type": "choice",
                "criteria": {
                    "standard": "Short, vague, or excuse-like response.",
                    "rare_boost": "Clear, accurate explanation in own words.",
                    "epic_boost": "Insightful Feynman-level explanation with concrete reasoning.",
                },
            },
        ],
    }

    try:
        with httpx.Client(timeout=15.0) as client:
            resp = client.post(
                PRISM_URL,
                headers={"api-subscription-key": api_key, "Content-Type": "application/json"},
                json=payload,
            )
            resp.raise_for_status()
            return _parse_live_prism(resp.json(), fallback)
    except Exception as exc:
        logger.warning("Sarvam Prism live call failed, using calibrated fallback: %s", exc)
        return fallback
