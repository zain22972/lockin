"""LOCK IN bot state logic — deterministic, no LLM, no DB.

Score from done/delay/streak input. Bot name + tier drive roast tone:
  good  -> hype only, no roast
  mid   -> medium callout (performative productivity)
  bad   -> strong roast
"""

from typing import Dict

MALE_STATES = {"good": "Locked In Bot", "mid": "Performative Bot", "bad": "Cooked Bot"}
FEMALE_STATES = {"good": "Girl Boss", "mid": "Performative Girlie", "bad": "Girlllll"}


def bot_score(tasks_done: int = 0, tasks_delayed: int = 0, streak: int = 0) -> int:
    """0-100. Start neutral; done helps, delay hurts hard, streak helps."""
    return max(0, min(100, 50 + tasks_done * 10 - tasks_delayed * 20 + streak * 5))


def bot_state(score: int, character: str = "male") -> Dict[str, object]:
    """Map score to state name + tier. Female = Girl Boss / Performative Girlie / Girlllll."""
    names = FEMALE_STATES if character == "female" else MALE_STATES
    tier = "good" if score >= 70 else ("mid" if score >= 30 else "bad")
    return {"state": names[tier], "tier": tier, "score": score}


# Everyday task agent: classify task -> concrete first action (deterministic).
# User approves any external send themselves — we never auto-send anything.
TASK_TYPES = [
    ("draft", ("essay", "write", "report", "draft", "email", "assignment", "paper", "resume"),
     "Write a 5-sentence ugly first draft for it right now — no editing allowed"),
    ("quiz", ("quiz", "test", "exam", "practice", "math", "physics", "chem", "solve", "pyq"),
     "Do 5 practice questions on it right now, timer on"),
    ("flashcards", ("memorize", "flashcard", "vocab", "definitions", "terms", "formula"),
     "Make 5 flashcards for its key terms, then drill them once"),
    ("list", ("list", "organize", "clean", "todo", "grocery", "errand", "laundry", "room"),
     "Write a 5-item list for it, then do item 1 immediately"),
    ("summary", ("read", "study", "chapter", "summar", "revise", "notes", "rag", "learn"),
     "Cover one small section of it, then summarize it in 5 bullet notes"),
    ("schedule", ("schedule", "calendar", "tomorrow", "week", "routine", "plan my day"),
     "Block a 25-minute slot for it in your calendar right now"),
]
DEFAULT_FIRST_STEP = ("lockin", "Open it and work on it for 25 minutes — phone in another room")


def first_step_done(task: str) -> Dict[str, str]:
    """Classify the delayed task and return a concrete first action + its type."""
    t = task.lower()
    for task_type, keywords, action in TASK_TYPES:
        if any(k in t for k in keywords):
            return {"type": task_type, "action": action}
    return {"type": DEFAULT_FIRST_STEP[0], "action": DEFAULT_FIRST_STEP[1]}
