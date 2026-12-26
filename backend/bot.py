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

LANGUAGES = ("hyderabadi", "hinglish", "hindi", "english", "kannada", "malayalam", "telugu")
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
            "kannada": "ಈಗಲೇ 5 ಸಾಲಿನ ರಫ್ ಫಸ್ಟ್ ಡ್ರಾಫ್ಟ್ ಬರೆಯಿರಿ — ಎಡಿಟ್ ಮಾಡಬೇಡಿ",
            "malayalam": "ഇപ്പോൾ തന്നെ 5 വരിയുള്ള ഒരു റഫ് ഫസ്റ്റ് ഡ്രാഫ്റ്റ് എഴുതൂ — എഡിറ്റ് ചെയ്യരുത്",
            "telugu": "ఇప్పుడే 5 లైన్ల రఫ్ ఫస్ట్ డ్రాఫ్ట్ రాయి — ఎడిటింగ్ అస్సలు వద్దు",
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
            "kannada": "ಈಗಲೇ ಟೈಮರ್ ಆನ್ ಮಾಡಿ 5 ಪ್ರಾಕ್ಟೀಸ್ ಪ್ರಶ್ನೆಗಳನ್ನು ಸಾಲ್ವ್ ಮಾಡಿ",
            "malayalam": "ഇപ്പോൾ തന്നെ ടൈമർ ഓൺ ചെയ്ത് 5 പ്രാക്ടീസ് ചോദ്യങ്ങൾ സോൾവ് ചെയ്യൂ",
            "telugu": "ఇప్పుడే టైమర్ ఆన్ చేసి 5 ప్రాక్టీస్ ప్రశ్నలు సాల్వ్ చేయి",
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
            "kannada": "ಇದರ 5 ಮುಖ್ಯ ಪದಗಳಿಗೆ ಫ್ಲ್ಯಾಶ್‌ಕಾರ್ಡ್ ಮಾಡಿ, ಒಮ್ಮೆ ರಿವೈಸ್ ಮಾಡಿ",
            "malayalam": "ഇതിന്റെ 5 പ്രധാന പദങ്ങൾക്ക് ഫ്ലാഷ്കാർഡ് ഉണ്ടാക്കി ഒരിക്കൽ റിവൈസ് ചെയ്യൂ",
            "telugu": "దీని 5 ముఖ్య పదాలకు ఫ్లాష్‌కార్డ్స్ చేసి ఒకసారి రివైజ్ చేయి",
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
            "dosa",
            "idli",
            "sambar",
            "upma",
            "pongal",
            "appam",
            "parotta",
            "puttu",
            "pulao",
            "rasam",
            "vada",
            "poha",
            "paratha",
        ),
        {
            "english": "Clear the counter, lay out all ingredients and pans, and put water/oil on heat right now",
            "hinglish": "Counter saaf kar, saare ingredients aur kadhai nikaal, aur gas on kar abhi",
            "hyderabadi": "Kitchen counter saaf kar, sab masala aur bartan nikaal, aur chulha jaldi on kar bhai",
            "hindi": "किचन काउंटर साफ़ करो, सारी सामग्री और बर्तन निकालो, और अभी गैस ऑन करो",
            "kannada": "ಅಡುಗೆ ಕೌಂಟರ್ ಕ್ಲೀನ್ ಮಾಡಿ, ಎಲ್ಲಾ ಪದಾರ್ಥ ಮತ್ತು ಪಾತ್ರೆ ತೆಗೆದು ಈಗಲೇ ಸ್ಟವ್ ಆನ್ ಮಾಡಿ",
            "malayalam": "അടുക്കള കൗണ്ടർ വൃത്തിയാക്കി, ചേരുവകളും പാത്രങ്ങളും എടുത്ത് ഇപ്പോൾ തന്നെ സ്റ്റൗ ഓൺ ചെയ്യൂ",
            "telugu": "కిచెన్ కౌంటర్ క్లీన్ చేసి, అన్ని పదార్థాలు, పాత్రలు తీసి ఇప్పుడే స్టవ్ ఆన్ చేయి",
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
            "kannada": "ಇದಕ್ಕೆ 5 ಪಾಯಿಂಟ್ ಲಿಸ್ಟ್ ಮಾಡಿ, ತಕ್ಷಣ ಮೊದಲನೆಯದನ್ನು ಮುಗಿಸಿ",
            "malayalam": "ഇതിനായി 5 പോയിന്റ് ലിസ്റ്റ് എഴുതി, ഉടനെ ആദ്യത്തേത് ചെയ്യൂ",
            "telugu": "దీనికి 5 పాయింట్ల లిస్ట్ రాసి, వెంటనే మొదటిది పూర్తి చేయి",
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
            "kannada": "ಇದರ ಒಂದು ಚಿಕ್ಕ ಭಾಗವನ್ನು ಓದಿ, 5 ಬುಲೆಟ್ ನೋಟ್ಸ್ ಬರೆಯಿರಿ",
            "malayalam": "ഇതിന്റെ ഒരു ചെറിയ ഭാഗം വായിച്ച് 5 ബുള്ളറ്റ് നോട്ട്സ് എഴുതൂ",
            "telugu": "దీనిలో ఒక చిన్న భాగం చదివి, 5 బుల్లెట్ నోట్స్ రాయి",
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
            "kannada": "ಈಗಲೇ ಕ್ಯಾಲೆಂಡರ್‌ನಲ್ಲಿ ಇದಕ್ಕೆ 25 ನಿಮಿಷದ ಸ್ಲಾಟ್ ಬ್ಲಾಕ್ ಮಾಡಿ",
            "malayalam": "ഇപ്പോൾ തന്നെ കലണ്ടറിൽ ഇതിനായി 25 മിനിറ്റ് സ്ലോട്ട് ബ്ലോക്ക് ചെയ്യൂ",
            "telugu": "ఇప్పుడే క్యాలెండర్‌లో దీనికి 25 నిమిషాల స్లాట్ బ్లాక్ చేయి",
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
        "kannada": "ಇದನ್ನು ತೆರೆದು 25 ನಿಮಿಷ ಕೆಲಸ ಮಾಡಿ — ಫೋನ್ ಬೇರೆ ರೂಮಿನಲ್ಲಿ ಇಡಿ",
        "malayalam": "ഇത് തുറന്ന് 25 മിനിറ്റ് ശ്രദ്ധിച്ച് ചെയ്യൂ — ഫോൺ വേറെ മുറിയിൽ വെക്കൂ",
        "telugu": "దీన్ని ఓపెన్ చేసి 25 నిమిషాలు పని చేయి — ఫోన్ వేరే గదిలో పెట్టు",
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
