"""Sarvam 105B adapter — roast + task breakdown (M1, live).

Product: Sarvam 105B (Token Factory)
Model:   sarvam-105b-conversations (32K, reasoning off — fast roast/plan)
Docs:    https://docs.sarvam.ai

Mock mode: set USE_MOCK_SARVAM=true (or omit SARVAM_API_KEY) to run
without spending credits. Real calls fall back to mock on error.
"""

import json
import os
import random
from typing import Any, Dict, List

DEFAULT_ROAST_LEVEL = "genz"  # clean filter ON

ROAST_SYSTEM_PROMPT = (
    "You are LOCK IN Bot, a Gen Z productivity coach for the LOCK IN app. "
    "The user names a task they have been delaying. Roast them lightly, "
    "then break the task into 3 small concrete steps. "
    "CLEAN FILTER ON: no profanity, no slurs, no hate, no harassment. "
    "Gen Z slang allowed (larping, cooked, touch grass, lock in). "
    "Keep roast under 2 sentences, steps under 15 words each. "
    "Reply with ONLY valid JSON: "
    '{"roast": "...", "steps": ["...", "...", "..."]}'
)

MOCK_ROASTS = [
    "Bro you've been 'about to start' for 3 hours. That's not planning, that's larping.",
    "You opened the syllabus, closed it, opened Instagram. Cooked behavior, honestly.",
    "The task isn't hard. Your scroll finger is just undefeated. Lock in.",
    "Talking about the task is not doing the task. Stop the TED talk and start.",
    "You've delayed this so long it's basically vintage. Still doable though.",
]


def _mock_response(task: str) -> Dict[str, Any]:
    """Deterministic-ish mock so tests and demo work with zero credits."""
    first = task.strip().split()[0] if task.strip() else "the thing"
    return {
        "roast": random.choice(MOCK_ROASTS),
        "steps": [
            f"Open {first} material, 25 min timer, phone in another room",
            "Write 3 bullet notes on what you just covered",
            "Do 1 tiny practice question, then take a 5 min break",
        ],
        "source": "mock",
    }


def _use_mock() -> bool:
    return os.environ.get("USE_MOCK_SARVAM", "").lower() in ("1", "true", "yes") or not os.environ.get(
        "SARVAM_API_KEY"
    )


def roast_and_plan(task: str, roast_level: str = DEFAULT_ROAST_LEVEL) -> Dict[str, Any]:
    """Roast the delayed task and break it into 3 steps.

    Returns {"roast": str, "steps": List[str], "source": "sarvam-105b-conversations"|"mock"}
    Never raises: real API failure falls back to mock.
    """
    if _use_mock():
        return _mock_response(task)

    try:
        from sarvamai import SarvamAI

        client = SarvamAI(api_subscription_key=os.environ["SARVAM_API_KEY"])
        response = client.chat.completions(
            messages=[
                {"role": "system", "content": ROAST_SYSTEM_PROMPT},
                {"role": "user", "content": f"Delayed task: {task}"},
            ],
            model="sarvam-105b-conversations",
            max_tokens=300,
        )
        content = response.choices[0].message.content
        data = json.loads(content)
        roast = str(data["roast"]).strip()
        steps: List[str] = [str(s).strip() for s in data["steps"]][:3]
        if not roast or not steps:
            raise ValueError("empty roast or steps")
        return {"roast": roast, "steps": steps, "source": "sarvam-105b-conversations"}
    except Exception:
        return _mock_response(task)
