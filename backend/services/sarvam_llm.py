"""Sarvam 105B adapter — roast + task breakdown (M1, live).

Product: Sarvam 105B (Token Factory)
Model:   sarvam-105b-conversations (32K, reasoning off — fast roast/plan)
Docs:    https://docs.sarvam.ai

Mock mode: USE_MOCK_SARVAM=true (or missing SARVAM_API_KEY) = zero credits.
Real calls have a 30s timeout and fall back to mock on any error.
"""

import json
import logging
import os
import random
import re
from typing import Any, Dict, List, Optional

from backend.bot import bot_score, bot_state, first_step_done

TIMEOUT_SECONDS = 30
logger = logging.getLogger("lockin.sarvam")


def _extract_json(content: str) -> Dict[str, Any]:
    """Parse model JSON even if wrapped in ```json fences or a preamble."""
    text = (content or "").strip()
    text = re.sub(r"^```(?:json)?\s*", "", text)
    text = re.sub(r"\s*```$", "", text)
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end <= start:
        raise ValueError(f"no JSON object in response: {text[:120]!r}")
    return json.loads(text[start : end + 1])

MOCK_ROASTS = {
    "bad": [
        "Bro you've been 'about to start' for 3 hours. That's not planning, that's larping.",
        "You opened the task, closed it, opened Instagram. Cooked behavior, honestly.",
        "You've delayed this so long it's basically vintage. Still doable though.",
    ],
    "mid": [
        "Aesthetic planning is not productivity. Nice notes, zero action. Touch grass, then lock in.",
        "You're doing busy-work around the task, not the task. I see you.",
    ],
}
MOCK_HYPE = [
    "LET'S GO. Streak's alive and you're actually him. Keep cooking.",
    "Certified locked in behavior. Aura through the roof. One more rep.",
]
MOCK_STEPS = [
    "25-minute timer, phone in another room",
    "Write 3 bullet notes on what you just covered",
    "Do 1 tiny practice rep, then a 5-minute break",
]

_client: Optional[Any] = None


def _use_mock() -> bool:
    return os.environ.get("USE_MOCK_SARVAM", "").lower() in ("1", "true", "yes") or not os.environ.get(
        "SARVAM_API_KEY"
    )


def _get_client() -> Any:
    """Lazy singleton with explicit timeout (AGENTS.md: timeout on every Sarvam call)."""
    global _client
    if _client is None:
        from sarvamai import SarvamAI

        _client = SarvamAI(api_subscription_key=os.environ["SARVAM_API_KEY"], timeout=TIMEOUT_SECONDS)
    return _client


def _intensity_word(roast_intensity: int) -> str:
    if roast_intensity <= 33:
        return "gentle teasing, keep it light"
    if roast_intensity <= 66:
        return "standard Gen Z banter"
    return "savage roast, maximum heat (still clean)"


def _build_system_prompt(roast_intensity: int, swear_filter: bool, state: Dict[str, object]) -> str:
    tier = state["tier"]
    name = state["state"]
    filter_rule = (
        "SWEAR FILTER ON: absolutely no profanity — not even mild words like damn, hell, or crap — "
        "no slurs, ever. "
        if swear_filter
        else "SWEAR FILTER OFF: spicier Gen Z slang allowed, but STILL no profanity, "
        "no slurs, no hate, no harassment, no targeted abuse. "
    )
    if tier == "good":
        return (
            "You are the LOCK IN app coach, a Gen Z productivity bot. "
            f"You are {name}. The user is on fire (done tasks, streak). "
            "NEVER criticise, NEVER roast, NEVER mention delays or flaws. "
            "Only celebrate their wins and hype them up. "
            f"{filter_rule}"
            "Also break their next task into 3 small concrete steps, each under 15 words. "
            'Reply with ONLY valid JSON: {"cheer": "praise under 2 sentences", '
            '"steps": ["...", "...", "..."]}'
        )
    tone = {
        "mid": f"You are {name}. The user is performative — keeps up appearances but isn't fully locked in. "
        "Medium callout: name the fake-busy behavior, then push ONE real step.",
        "bad": f"You are {name}. The user has been delaying and breaking promises. "
        "Roast them hard — call out the larping directly — then push ONE real step.",
    }[tier]
    return (
        "You are the LOCK IN app coach, a Gen Z productivity bot. "
        f"{tone} "
        f"Roast intensity slider is {roast_intensity}/100: {_intensity_word(roast_intensity)}. "
        f"{filter_rule}"
        "Then break their delayed task into 3 small concrete steps, each under 15 words. "
        "Roast under 2 sentences. "
        'Reply with ONLY valid JSON: {"roast": "...", "steps": ["...", "...", "..."]}'
    )


def _mock_response(state: Dict[str, object]) -> Dict[str, Any]:
    tier = state["tier"]
    roast = random.choice(MOCK_HYPE if tier == "good" else MOCK_ROASTS[tier])
    return {"roast": roast, "steps": MOCK_STEPS[:], "source": "mock"}


def roast_and_plan(
    task: str,
    roast_intensity: int = 50,
    swear_filter: bool = True,
    character: str = "male",
    tasks_done: int = 0,
    tasks_delayed: int = 0,
    streak: int = 0,
) -> Dict[str, Any]:
    """Roast the delayed task, break it into 3 steps, add bot state + first action.

    Returns roast, steps, first_step_done {type, action}, bot_state, score, source.
    Never raises: real API failure falls back to mock.
    """
    score = bot_score(tasks_done, tasks_delayed, streak)
    state = bot_state(score, character)
    first = first_step_done(task)

    if _use_mock():
        result = _mock_response(state)
    else:
        result = None
        text_key = "cheer" if state["tier"] == "good" else "roast"
        for attempt in (1, 2):
            try:
                response = _get_client().chat.completions(
                    messages=[
                        {"role": "system", "content": _build_system_prompt(roast_intensity, swear_filter, state)},
                        {"role": "user", "content": f"Delayed task: {task}"},
                    ],
                    model="sarvam-105b-conversations",
                    max_tokens=500,
                )
                data = _extract_json(response.choices[0].message.content)
                text = str(data[text_key]).strip()
                steps: List[str] = [str(s).strip() for s in data["steps"]][:3]
                if not text or not steps:
                    raise ValueError("empty response text or steps")
                result = {"roast": text, "steps": steps, "source": "sarvam-105b-conversations"}
                break
            except Exception as exc:
                logger.warning("Sarvam 105B attempt %d failed: %s: %s", attempt, type(exc).__name__, str(exc)[:200])
        if result is None:
            logger.warning("Sarvam 105B failed twice; returning mock fallback")
            result = _mock_response(state)

    result.update(
        {
            "first_step_done": first["action"],
            "task_type": first["type"],
            "bot_state": state["state"],
            "bot_tier": state["tier"],
            "score": score,
        }
    )
    return result
