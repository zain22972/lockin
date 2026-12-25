"""Sarvam 105B adapter — roast + task breakdown (M1, live).

Product: Sarvam 105B (Token Factory)
Model:   sarvam-105b-conversations (32K, reasoning off — fast roast/plan)
Docs:    https://docs.sarvam.ai

Language: hyderabadi (default, Roman Hyderabadi slang) | hinglish (Roman mix)
          | hindi (Devanagari) | english.
Mock mode: USE_MOCK_SARVAM=true (or missing SARVAM_API_KEY) = zero credits.
Real calls have a 30s timeout and fall back to mock on any error.
"""

import json
import logging
import os
import random
import re
from typing import Any, Dict, List, Optional

from backend.bot import (
    DEFAULT_LANGUAGE,
    bot_score,
    bot_state,
    first_step_done,
    normalize_language,
    normalize_roast_tier,
    persona_for,
)

TIMEOUT_SECONDS = 30
logger = logging.getLogger("lockin.sarvam")
DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
MIXED_SCRIPT_WORD_RE = re.compile(r"(?:[\u0900-\u097F][A-Za-z]|[A-Za-z][\u0900-\u097F])")


def _extract_json(content: str) -> Dict[str, Any]:
    """Parse model JSON even if wrapped in ```json fences or a preamble."""
    text = (content or "").strip()
    text = re.sub(r"^```(?:json)?\s*", "", text)
    text = re.sub(r"\s*```$", "", text)
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end <= start:
        raise ValueError(f"no JSON object in response: {text[:120]!r}")
    return json.loads(text[start : end + 1])


# Mock copy is deterministic templates (no credits) and mirrors real prompt rules:
# clean pools for swear_filter=True, mild-spice pools for swear_filter=False.
MOCK_ROASTS = {
    "hyderabadi": {
        "bad": [
            "Bhai tu teen ghante se 'bas abhi start karta hoon' bol raha hai. Ye planning nahi, larping hai — kaiku time waste kar raha hai?",
            "Task khola, band kiya, Instagram khol liya. Cooked behaviour hai dost, hau.",
            "Itna delay kar diya ki task vintage ban gaya. Jaldi kar bhai, abhi bhi ho jayega.",
        ],
        "mid": [
            "Aesthetic planning productivity nahi hai. Notes sundar hain, action zero. Kaiku bas soch raha hai? Kaam shuru kar.",
            "Task ke aas-paas busy-work kar raha hai, task khud nahi. Light le dost, shuru ho ja.",
        ],
    },
    "english": {
        "bad": [
            "Bro you've been 'about to start' for 3 hours. That's not planning, that's larping.",
            "You opened the task, closed it, opened Instagram. Cooked behavior, honestly.",
            "You've delayed this so long it's basically vintage. Still doable though.",
        ],
        "mid": [
            "Aesthetic planning is not productivity. Nice notes, zero action. Touch grass, then lock in.",
            "You're doing busy-work around the task, not the task. I see you.",
        ],
    },
    "hinglish": {
        "bad": [
            "Bro tu 3 ghante se 'bas ab start karta hoon' bol raha hai. Ye planning nahi, larping hai.",
            "Task khola, band kiya, Instagram khol liya. Cooked behaviour hai bhai.",
            "Itna delay kar diya ki task vintage ban gaya. Par abhi bhi ho jayega.",
        ],
        "mid": [
            "Aesthetic planning productivity nahi hai. Notes sundar hain, action zero. Grass touch kar, phir lock in.",
            "Task ke aas-paas busy-work kar raha hai, task khud nahi. Main dekh raha hoon.",
        ],
    },
    "hindi": {
        "bad": [
            "भई तू तीन घंटे से 'बस अभी शुरू करता हूँ' बोल रहा है। ये प्लानिंग नहीं, लार्पिंग है।",
            "टास्क खोला, बंद किया, इंस्टाग्राम खोल लिया। कुक्ड बिहेवियर है यार।",
            "इतना डिले कर दिया कि टास्क विंटेज बन गया। लेकिन अभी भी हो जाएगा।",
        ],
        "mid": [
            "एस्थेटिक प्लानिंग प्रोडक्टिविटी नहीं है। नोट्स सुंदर हैं, एक्शन ज़ीरो। घास छू, फिर लॉक इन कर।",
            "टास्क के आसपास बिज़ी-वर्क कर रहा है, टास्क खुद नहीं। मैं देख रहा हूँ।",
        ],
    },
}

MOCK_ROASTS_OFF = {
    "hyderabadi": {
        "bad": [
            "Bhai baigan, tu teen ghante se 'bas abhi start karta hoon' bol raha hai. Ye planning nahi, larping hai — kaiku time waste kar raha hai?",
            "Task khola, band kiya, Instagram khol liya. Kya baigan behaviour hai dost, cooked.",
            "Itna delay kar diya ki task vintage ban gaya. Lanja mat ban, abhi bhi ho jayega.",
        ],
        "mid": [
            "Aesthetic planning productivity nahi hai, baigan. Notes sundar hain, action zero. Shuru ho ja.",
            "Task ke aas-paas busy-work kar raha hai, task khud nahi. Dhed mat ban, light le aur kaam kar.",
        ],
    },
    "english": {
        "bad": [
            "Damn bro, you've been 'about to start' for 3 hours. That's not planning, that's larping.",
            "Hell no — you opened the task, closed it, opened Instagram. Cooked behavior, honestly.",
            "You've delayed this so long it's basically vintage. Crap excuse, still doable though.",
        ],
        "mid": [
            "Aesthetic planning isn't productivity, damn right. Nice notes, zero action. Touch grass, then lock in.",
            "You're doing busy-work around the task, not the task. Hell of a show — now lock in.",
        ],
    },
    "hinglish": {
        "bad": [
            "Bhai damn, tu 3 ghante se 'bas ab start karta hoon' bol raha hai. Ye planning nahi, larping hai.",
            "Task khola, band kiya, Instagram khol liya. Crap behaviour hai bhai, cooked.",
            "Itna delay kar diya ki task vintage ban gaya. Hell yaar, abhi bhi ho jayega.",
        ],
        "mid": [
            "Aesthetic planning productivity nahi hai, yaar. Notes sundar hain, action zero. Touch grass, phir lock in.",
            "Task ke aas-paas busy-work kar raha hai, task khud nahi. Damn, main dekh raha hoon.",
        ],
    },
    "hindi": {
        "bad": [
            "धत् भई, तू तीन घंटे से 'बस अभी शुरू करता हूँ' बोल रहा है। ये प्लानिंग नहीं, लार्पिंग है।",
            "टास्क खोला, बंद किया, इंस्टाग्राम खोल लिया। क्या बकवास कुक्ड बिहेवियर है यार।",
            "इतना डिले कर दिया कि टास्क विंटेज बन गया। अरे यार, अब भी हो जाएगा।",
        ],
        "mid": [
            "एस्थेटिक प्लानिंग प्रोडक्टिविटी नहीं है यार। नोट्स सुंदर हैं, एक्शन ज़ीरो। घास छू, फिर लॉक इन कर।",
            "टास्क के आसपास बिज़ी-वर्क, टास्क खुद नहीं। धत्, मैं देख रहा हूँ।",
        ],
    },
}

MOCK_HYPE = {
    "hyderabadi": [
        "Hau hau! Streak zinda hai aur tu sach mein locked in hai. Aise hi jamke reh!",
        "Certified locked in behaviour. Aura aasman pe. Ek aur rep maar!",
    ],
    "english": [
        "LET'S GO. Streak's alive and you're actually him. Keep cooking.",
        "Certified locked in behavior. Aura through the roof. One more rep.",
    ],
    "hinglish": [
        "LET'S GO bhai! Streak zinda hai aur tu sach mein locked in hai. Aise hi jamke reh.",
        "Certified locked in behaviour. Aura aasman pe. Ek aur rep maar.",
    ],
    "hindi": [
        "चलो शाबाश! स्ट्रीक ज़िंदा है और तू सच में लॉक्ड इन है। ऐसे ही जमे रह।",
        "सर्टिफाइड लॉक्ड इन बिहेवियर। ऑरा आसमान पर। एक और रेप मार।",
    ],
}

MOCK_STEPS = {
    "hyderabadi": [
        "25 minute ka timer laga, phone doosre kamre mein rakh",
        "Jo abhi padha uske 3 bullet notes likh",
        "1 chhota practice sawal kar, phir 5 minute break le",
    ],
    "english": [
        "25-minute timer, phone in another room",
        "Write 3 bullet notes on what you just covered",
        "Do 1 tiny practice rep, then a 5-minute break",
    ],
    "hinglish": [
        "25-minute timer laga, phone doosre kamre mein rakh",
        "Jo abhi cover kiya uske 3 bullet notes likh",
        "1 chhota practice rep kar, phir 5-minute break le",
    ],
    "hindi": [
        "25 मिनट का टाइमर लगाओ, फ़ोन दूसरे कमरे में रखो",
        "अभी जो पढ़ा उसके 3 बुलेट नोट्स लिखो",
        "1 छोटा प्रैक्टिस सवाल करो, फिर 5 मिनट का ब्रेक लो",
    ],
}

LANGUAGE_RULES = {
    "hyderabadi": (
        "OUTPUT LANGUAGE = HYDERABADI: Write the roast/cheer and all 3 steps in natural Hyderabadi "
        "Hindi with local Hyderabadi slang in ROMAN script (Latin letters) only — use words like "
        "'Bhai', 'kaiku', 'hau', 'nakko', 'light le', 'dost', 'jaldi', 'mast'. NEVER use Devanagari "
        "characters and never mix scripts inside a word. "
        "Example: 'Bhai tu abhi bhi phone scroll kar raha hai? Kaiku time waste kar raha hai — "
        "phone door rakh aur 25 minute lock in kar.' "
    ),
    "english": (
        "OUTPUT LANGUAGE = ENGLISH: Write the roast/cheer and all 3 steps in English. "
        "Use Latin script only, no Devanagari. "
    ),
    "hinglish": (
        "OUTPUT LANGUAGE = HINGLISH: Write the roast/cheer and all 3 steps in natural Hinglish — "
        "a Hindi + English code-mix in ROMAN script (Latin letters) only. NEVER use Devanagari characters. "
        "Example: 'Bhai tu aaj bhi scroll kar raha hai? Phone door rakh aur 25 minute lock in kar.' "
    ),
    "hindi": (
        "OUTPUT LANGUAGE = HINDI: Write the roast/cheer and all 3 steps in Hindi using Devanagari script "
        "(देवनागरी) only. Never write Hindi words in Latin letters and never mix scripts inside a word "
        "(write 'भई', never 'बhai'). Only technical acronyms like DBMS, RAG or SQL may stay in Latin. "
        "Example: 'भई तू अभी भी स्क्रॉल कर रहा है? फ़ोन दूर रख और 25 मिनट लॉक इन कर।' "
    ),
}

from backend.services.sarvam_auth import get_request_sarvam_key, is_mock_mode, resolve_sarvam_api_key

_client: Optional[Any] = None


def _use_mock() -> bool:
    return is_mock_mode()


def _get_client() -> Any:
    """Lazy singleton with explicit timeout (AGENTS.md: timeout on every Sarvam call)."""
    from sarvamai import SarvamAI

    req_key = get_request_sarvam_key()
    if req_key:
        return SarvamAI(api_subscription_key=req_key, timeout=TIMEOUT_SECONDS)
    global _client
    if _client is None:
        _client = SarvamAI(api_subscription_key=resolve_sarvam_api_key(), timeout=TIMEOUT_SECONDS)
    return _client


def _intensity_word(roast_intensity: int) -> str:
    if roast_intensity <= 33:
        return "gentle teasing, keep it light"
    if roast_intensity <= 66:
        return "standard Gen Z banter"
    return "savage roast, maximum heat"


def _language_rule(language: str) -> str:
    return LANGUAGE_RULES[normalize_language(language)]


HARD_BAN_RULE = (
    "HARD BAN (all tiers, always): NEVER use slurs, hate speech, harassment, or attacks on "
    "identity, caste, religion, gender, body, appearance or mental health. Never encourage "
    "self-harm. No targeted abuse. "
)

PERSONA_RULES = {
    "sharp_funny": (
        "PERSONA (male bot): sharper and funnier — quick wit, punchy lines, playful ribbing, "
        "never cruel. "
    ),
    "supportive_tough_love": (
        "PERSONA (female bot): supportive tough-love hype — warm but firm, believes in the user, "
        "cheers them on and calls out excuses without shame. "
    ),
}


def _filter_rule(swear_filter: bool, roast_tier: Optional[str] = None) -> str:
    """Tier takes precedence when sent; legacy swear_filter still works."""
    tier = normalize_roast_tier(roast_tier)
    if tier == "clean" or (tier is None and swear_filter):
        return (
            "SWEAR FILTER ON — ZERO PROFANITY: absolutely no swear words or gaalis at all — "
            "not even mild ones like damn, hell, crap, baigan, lanja, dhed, or bakwaas. "
            "No slurs, no hate, ever. This rule always wins over the roast intensity slider. "
            f"{HARD_BAN_RULE}"
        )
    if tier == "unfiltered":
        return (
            "ROAST TIER = UNFILTERED — MILD PROFANITY ALLOWED: mild profanity is allowed for "
            "flavour (e.g. 'damn', 'hell', 'crap', 'baigan', 'lanja', 'dhed', 'bakwaas') — keep "
            "it playful and at most one mild word. Strong/explicit profanity, slurs, hate, "
            "harassment, family/caste/religion/gender attacks and targeted abuse are strictly "
            "forbidden. " + HARD_BAN_RULE + " "
            "This rule always wins over the roast intensity slider. "
        )
    return (
        "SWEAR FILTER OFF — MILD GEN Z / HYDERABADI GAALI ALLOWED: mild Gen Z swears and "
        "Hyderabadi/Hinglish gaali-slang are okay for flavour (e.g. 'damn', 'hell', 'crap', "
        "'baigan', 'lanja', 'dhed', 'bhai', 'yaar', 'bakwaas'), but strong/explicit profanity, "
        "slurs, hate, harassment, family/caste/religion/gender attacks and targeted abuse are "
        "STILL strictly forbidden. Use at most one mild word, keep it playful and never cruel, "
        "and match the selected language's flavour. " + HARD_BAN_RULE + " "
        "This rule always wins over the roast intensity slider. "
    )


def _build_system_prompt(
    roast_intensity: int,
    swear_filter: bool,
    state: Dict[str, object],
    language: str = DEFAULT_LANGUAGE,
    roast_tier: Optional[str] = None,
    persona: Optional[str] = None,
) -> str:
    tier = state["tier"]
    name = state["state"]
    lang_rule = _language_rule(language)
    filter_rule = _filter_rule(swear_filter, roast_tier)
    persona_rule = PERSONA_RULES.get(persona or "", "")
    slider_rule = (
        f"Roast intensity slider is {roast_intensity}/100: {_intensity_word(roast_intensity)}. "
        "The slider controls how hard you roast; the swear filter rule always wins. "
    )
    if tier == "good":
        return (
            "You are the LOCK IN app coach, a Gen Z productivity bot. "
            f"You are {name}. The user is on fire (done tasks, streak). "
            "NEVER criticise, NEVER roast, NEVER mention delays or flaws. "
            "Only celebrate their wins and hype them up. "
            f"{persona_rule}"
            f"{lang_rule}"
            f"{filter_rule}"
            "Also break their next task into 3 small concrete steps, each under 15 words. "
            f"Every string value (cheer and all 3 steps) must be in {normalize_language(language)}. "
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
        f"{persona_rule}"
        f"{slider_rule}"
        f"{lang_rule}"
        f"{filter_rule}"
        "Then break their delayed task into 3 small concrete steps, each under 15 words. "
        "Roast under 2 sentences. "
        f"Every string value (roast and all 3 steps) must be in {normalize_language(language)}. "
        'Reply with ONLY valid JSON: {"roast": "...", "steps": ["...", "...", "..."]}'
    )


def _matches_language(texts: List[str], language: str) -> bool:
    """Guard the selected output language/script; mismatch triggers retry then mock fallback."""
    joined = " ".join(texts)
    has_latin = bool(re.search(r"[A-Za-z]", joined))
    has_devanagari = bool(DEVANAGARI_RE.search(joined))
    has_mixed_word = bool(MIXED_SCRIPT_WORD_RE.search(joined))
    if language == "hindi":
        return has_devanagari and not has_mixed_word
    # Hyderabadi, Hinglish and English are all Roman/Latin script only.
    return has_latin and not has_devanagari and not has_mixed_word


def _mock_response(
    state: Dict[str, object],
    language: str = DEFAULT_LANGUAGE,
    swear_filter: bool = True,
    roast_tier: Optional[str] = None,
    task: str = "",
    task_type: str = "",
) -> Dict[str, Any]:
    lang = normalize_language(language)
    tier = state["tier"]
    resolved = normalize_roast_tier(roast_tier)
    clean = resolved == "clean" if resolved else swear_filter
    if tier == "good":
        pool = MOCK_HYPE[lang]
    else:
        pool = (MOCK_ROASTS if clean else MOCK_ROASTS_OFF)[lang][tier]
    steps = _task_aware_mock_steps(task, task_type, lang)
    return {"roast": random.choice(pool), "steps": steps, "source": "mock"}


def _task_aware_mock_steps(task: str, task_type: str, lang: str) -> List[str]:
    """Build 3 localized mock steps grounded in the user's actual task while preserving script rules."""
    raw = re.sub(r"\s+", " ", (task or "").strip()).rstrip(".!?")
    if not raw:
        return MOCK_STEPS[lang][:]
    # For Hindi output, avoid injecting arbitrary Latin words; keep clean Devanagari steps.
    topic = raw[:48]
    if lang == "hindi":
        if task_type == "cooking":
            return [
                "रसोई का काउंटर साफ़ करो और सारी सामग्री व बर्तन बाहर निकाल लो",
                "मध्यम आंच पर पैन गर्म करो और मुख्य डिश बिना फ़ोन देखे पकाओ",
                "नमक-मसाला चखो, प्लेट में निकालो और तुरंत बर्तन भिगो दो",
            ]
        return MOCK_STEPS["hindi"][:]
    # Strip any Devanagari from Roman-script modes so script guard always holds.
    topic_roman = DEVANAGARI_RE.sub("", topic).strip()
    if not topic_roman:
        return MOCK_STEPS[lang][:]
    if task_type == "cooking":
        if lang == "hyderabadi":
            return [
                f"'{topic_roman}' ke saare ingredients aur bartan counter pe nikaal le",
                f"Phone side rakh ke '{topic_roman}' medium flame pe step-by-step paka",
                "Namak-masala check kar, plate kar aur kitchen clean kar de",
            ]
        if lang == "hinglish":
            return [
                f"'{topic_roman}' ke saare ingredients aur pan ready kar le",
                f"Phone door rakh aur '{topic_roman}' focus ke saath cook kar",
                "Taste check kar, serve kar aur counter clean kar",
            ]
        return [
            f"Lay out all ingredients and cookware for '{topic_roman}'",
            f"Keep phone away and cook '{topic_roman}' on steady heat",
            "Taste, plate up, and soak the pans right away",
        ]
    if lang == "hyderabadi":
        return [
            f"Phone side rakh aur '{topic_roman}' ka pehla chhota hissa khol",
            f"25 minute bina scroll kiye '{topic_roman}' pe solid kaam kar",
            f"'{topic_roman}' ka result check kar aur next step likh le",
        ]
    if lang == "hinglish":
        return [
            f"Phone door rakh aur '{topic_roman}' ka pehla concrete step khol",
            f"25-minute timer pe '{topic_roman}' bina distraction complete kar",
            f"'{topic_roman}' review kar aur 3 key takeaways note kar",
        ]
    return [
        f"Put phone away and open the exact workspace for '{topic_roman}'",
        f"Work straight on '{topic_roman}' for 25 focused minutes without tab-hopping",
        f"Verify what you finished on '{topic_roman}' and log your win",
    ]


def roast_and_plan(
    task: str,
    roast_intensity: int = 50,
    swear_filter: bool = True,
    character: str = "male",
    tasks_done: int = 0,
    tasks_delayed: int = 0,
    streak: int = 0,
    language: str = DEFAULT_LANGUAGE,
    roast_tier: Optional[str] = None,
    persona: Optional[str] = None,
) -> Dict[str, Any]:
    """Roast the delayed task, break it into 3 steps, add bot state + first action.

    Returns roast, steps, first_step_done {type, action}, bot_state, score, language, source.
    Optional Part 5 fields: roast_tier (clean|mild|unfiltered), persona.
    Never raises: real API failure falls back to mock.
    """
    lang = normalize_language(language)
    tier_id = normalize_roast_tier(roast_tier)
    persona_id = persona or persona_for(character)
    score = bot_score(tasks_done, tasks_delayed, streak)
    state = bot_state(score, character)
    first = first_step_done(task, lang)
    clean = tier_id == "clean" if tier_id else swear_filter

    if _use_mock():
        result = _mock_response(state, lang, clean, tier_id, task=task, task_type=first["type"])
    else:
        result = None
        text_key = "cheer" if state["tier"] == "good" else "roast"
        for attempt in (1, 2):
            try:
                response = _get_client().chat.completions(
                    messages=[
                        {
                            "role": "system",
                            "content": _build_system_prompt(
                                roast_intensity, swear_filter, state, lang, tier_id, persona_id
                            ),
                        },
                        {
                            "role": "user",
                            "content": f"Delayed task: {task}\nReply in {lang} as instructed.",
                        },
                    ],
                    model="sarvam-105b-conversations",
                    max_tokens=500,
                )
                data = _extract_json(response.choices[0].message.content)
                text = str(data[text_key]).strip()
                steps: List[str] = [str(s).strip() for s in data["steps"]][:3]
                if not text or not steps:
                    raise ValueError("empty response text or steps")
                if not _matches_language([text, *steps], lang):
                    raise ValueError(f"output did not match requested language/script: {lang}")
                result = {"roast": text, "steps": steps, "source": "sarvam-105b-conversations"}
                break
            except Exception as exc:
                logger.warning("Sarvam 105B attempt %d failed: %s: %s", attempt, type(exc).__name__, str(exc)[:200])
        if result is None:
            logger.warning("Sarvam 105B failed twice; returning mock fallback")
            result = _mock_response(state, lang, clean, tier_id, task=task, task_type=first["type"])

    result.update(
        {
            "first_step_done": first["action"],
            "task_type": first["type"],
            "bot_state": state["state"],
            "bot_tier": state["tier"],
            "score": score,
            "language": lang,
        }
    )
    return result
