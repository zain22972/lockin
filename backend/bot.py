"""LOCK IN bot state logic — deterministic, no LLM, no DB.

Score from done/delay/streak input. Bot name + tier drive roast tone:
  good  -> hype only, no roast
  mid   -> medium callout (performative productivity)
  bad   -> strong roast

Language: hyderabadi (default, Roman Hyderabadi slang) | hinglish (Roman mix)
          | hindi (Devanagari) | english.
"""

from typing import Dict, Optional

MALE_STATES = {"good": "Locked In Bot", "mid": "Performative Bot", "bad": "Cooked Bot"}
FEMALE_STATES = {"good": "Girl Boss", "mid": "Performative Girlie", "bad": "Girlllll"}

LANGUAGES = ("hyderabadi", "hinglish", "hindi", "english")
DEFAULT_LANGUAGE = "hyderabadi"

# Part 5: voice/persona tiers. Optional fields keep old clients working.
ROAST_TIERS = ("clean", "mild", "unfiltered")
DEFAULT_ROAST_TIER = "clean"
PERSONAS = {
    "male": "sharp_funny",
    "female": "supportive_tough_love",
}


def normalize_language(language: Optional[str]) -> str:
    """Fallback to Hyderabadi for missing/unknown values."""
    return language if language in LANGUAGES else DEFAULT_LANGUAGE


def normalize_roast_tier(roast_tier: Optional[str]) -> Optional[str]:
    """Return a valid tier or None so legacy swear_filter behaviour applies."""
    return roast_tier if roast_tier in ROAST_TIERS else None


def persona_for(character: Optional[str]) -> str:
    return PERSONAS.get(character or "male", PERSONAS["male"])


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
    (
        "draft",
        ("essay", "write", "report", "draft", "email", "assignment", "paper", "resume", "असाइनमेंट", "निबंध", "लिख"),
        {
            "english": "Write a 5-sentence ugly first draft for it right now — no editing allowed",
            "hinglish": "Abhi iska 5-line ugly first draft likh — editing allowed nahi hai",
            "hyderabadi": "Isko abhi 5 line ka kachcha draft likh — editing baigan, jaldi start kar",
            "hindi": "अभी इसका 5 लाइन का कच्चा पहला ड्राफ़्ट लिखो — बिना एडिट किए",
        },
    ),
    (
        "quiz",
        ("quiz", "test", "exam", "practice", "math", "physics", "chem", "solve", "pyq", "टेस्ट", "सवाल", "परीक्षा"),
        {
            "english": "Do 5 practice questions on it right now, timer on",
            "hinglish": "Abhi is par 5 practice questions solve kar, timer on kar",
            "hyderabadi": "Ispe abhi 5 practice sawal solve kar, timer on kar — kaiku wait kar raha hai?",
            "hindi": "अभी इसके 5 प्रैक्टिस सवाल हल करो, टाइमर ऑन करो",
        },
    ),
    (
        "flashcards",
        ("memorize", "flashcard", "vocab", "definitions", "terms", "formula", "याद", "फ्लैशकार्ड"),
        {
            "english": "Make 5 flashcards for its key terms, then drill them once",
            "hinglish": "Iske 5 key terms ke flashcards bana, phir ek baar revise kar",
            "hyderabadi": "Iski 5 main terms ke flashcards bana, phir ek baar revise kar — hau, easy hai",
            "hindi": "इसके 5 मुख्य शब्दों के फ़्लैशकार्ड बनाओ, फिर एक बार दोहराओ",
        },
    ),
    (
        "cooking",
        (
            "cook",
            "recipe",
            "biryani",
            "dinner",
            "lunch",
            "breakfast",
            "meal",
            "kitchen",
            "paneer",
            "chicken",
            "pasta",
            "curry",
            "omelette",
            "bake",
            "khana",
            "पका",
            "खाना",
        ),
        {
            "english": "Clear the counter, lay out all ingredients and pans, and put water/oil on heat right now",
            "hinglish": "Counter saaf kar, saare ingredients aur kadhai nikaal, aur gas on kar abhi",
            "hyderabadi": "Kitchen counter saaf kar, sab masala aur bartan nikaal, aur chulha jaldi on kar bhai",
            "hindi": "किचन काउंटर साफ़ करो, सारी सामग्री और बर्तन निकालो, और अभी गैस ऑन करो",
        },
    ),
    (
        "list",
        ("list", "organize", "clean", "todo", "grocery", "errand", "laundry", "room", "लिस्ट", "साफ"),
        {
            "english": "Write a 5-item list for it, then do item 1 immediately",
            "hinglish": "Iske 5 points ki list bana, phir point 1 turant kar",
            "hyderabadi": "Iski 5 points ki list bana, phir point 1 turant kar — light mat le, shuru ho ja",
            "hindi": "इसकी 5 पॉइंट की लिस्ट बनाओ, फिर पॉइंट 1 तुरंत करो",
        },
    ),
    (
        "summary",
        ("read", "study", "chapter", "summar", "revise", "notes", "rag", "learn", "पढ़", "नोट्स", "समरी", "अध्याय"),
        {
            "english": "Cover one small section of it, then summarize it in 5 bullet notes",
            "hinglish": "Iska ek chhota section cover kar, phir 5 bullet notes mein summarize kar",
            "hyderabadi": "Iska ek chhota section cover kar, phir 5 bullet notes mein summary likh — bas itna hi",
            "hindi": "इसका एक छोटा सेक्शन पढ़ो, फिर 5 बुलेट नोट्स में समरी लिखो",
        },
    ),
    (
        "schedule",
        ("schedule", "calendar", "tomorrow", "week", "routine", "plan my day", "प्लान", "कल", "कैलेंडर"),
        {
            "english": "Block a 25-minute slot for it in your calendar right now",
            "hinglish": "Abhi calendar mein iske liye 25-minute ka slot block kar",
            "hyderabadi": "Abhi calendar mein iske liye 25 minute ka slot block kar — kal pe nakko chhod",
            "hindi": "अभी कैलेंडर में इसके लिए 25 मिनट का स्लॉट ब्लॉक करो",
        },
    ),
]
DEFAULT_FIRST_STEP = (
    "lockin",
    {
        "english": "Open it and work on it for 25 minutes — phone in another room",
        "hinglish": "Ise khol aur 25 minute kaam kar — phone doosre kamre mein",
        "hyderabadi": "Ise khol aur 25 minute kaam kar — phone doosre kamre mein rakh, nakko idhar udhar dekh",
        "hindi": "इसे खोलो और 25 मिनट काम करो — फ़ोन दूसरे कमरे में रखो",
    },
)


def first_step_done(task: str, language: str = DEFAULT_LANGUAGE) -> Dict[str, str]:
    """Classify the delayed task and return a concrete first action in the chosen language."""
    lang = normalize_language(language)
    t = task.lower()
    for task_type, keywords, actions in TASK_TYPES:
        if any(k in t for k in keywords):
            return {"type": task_type, "action": actions[lang]}
    return {"type": DEFAULT_FIRST_STEP[0], "action": DEFAULT_FIRST_STEP[1][lang]}
