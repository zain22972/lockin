"""Sarvam Voice Agents (Samvaad) skeleton adapter.

Official documentation (https://docs.sarvam.ai/voice-agents/introduction):
  - Platform:     Sarvam Voice Agents (Samvaad) — saaras:v4 ASR +
                  sarvam-105b-conversations LLM + bulbul:v4-flash TTS
  - REST Auth:    X-API-Key: <SARVAM_VOICE_AGENT_API_KEY>
  - Service URLs:
      * Authoring / Deployments: https://apps.sarvam.ai/api/app-authoring
      * Knowledge Bases:         https://apps.sarvam.ai/api/sarvam-kb
      * Instant Outbound:        https://apps.sarvam.ai/api/outbounds
      * Campaigns & Cohorts:     https://apps.sarvam.ai/api/scheduling
      * Analytics & Boards:      https://apps.sarvam.ai/api/analytics
      * Tests / Evals:           https://apps.sarvam.ai/api/evals
  - Python SDK:   sarvam-conv-ai-sdk (AsyncSamvaadAgent, InteractionConfig, InteractionType)
  - Web SDK:      @sarvam/voice-agents-sdk/browser (ConversationAgent) & @sarvam/voice-agents-embed

Status: SKELETON (mock-ready). Produces a ready-to-wire Samvaad agent blueprint
and headless InteractionConfig session descriptor without exposing secrets.
"""

from __future__ import annotations

import json
import logging
import os
import re
import time
import uuid
from typing import Any, Dict, Iterator, List, Literal, Optional

from backend.bot import first_step_done, normalize_language
from backend.services.sarvam_auth import is_mock_mode, resolve_sarvam_api_key
from backend.services.sarvam_tts import bulbul_language_code, resolve_speaker

Language = Literal["hyderabadi", "hinglish", "hindi", "english", "kannada", "malayalam", "telugu"]
Character = Literal["male", "female"]
RoastTier = Literal["clean", "mild", "unfiltered"]
PlanCategory = Literal["cooking", "study", "coding", "writing", "fitness", "errand", "general"]

logger = logging.getLogger("lockin.agent")
DURATION_RE = re.compile(r"\b(\d{1,3})\s*(?:mins?|minutes?|m\b)", re.IGNORECASE)

SAMVAAD_SERVICE_URLS: Dict[str, str] = {
    "authoring": "https://apps.sarvam.ai/api/app-authoring",
    "knowledge_bases": "https://apps.sarvam.ai/api/sarvam-kb",
    "outbounds": "https://apps.sarvam.ai/api/outbounds",
    "scheduling": "https://apps.sarvam.ai/api/scheduling",
    "analytics": "https://apps.sarvam.ai/api/analytics",
    "evals": "https://apps.sarvam.ai/api/evals",
}

REQUIRED_ENV_VARS = (
    "SARVAM_VOICE_AGENT_API_KEY",
    "SARVAM_ORG_ID",
    "SARVAM_WORKSPACE_ID",
    "SARVAM_AGENT_APP_ID",
)

SAMVAAD_LANGUAGE_NAME: Dict[Language, str] = {
    "hyderabadi": "Hindi",
    "hinglish": "Hindi",
    "hindi": "Hindi",
    "english": "English",
    "kannada": "Kannada",
    "malayalam": "Malayalam",
    "telugu": "Telugu",
}

GREETING_BY_LANG: Dict[Language, str] = {
    "hyderabadi": "Hau bhai, LOCK IN check-in call hai — phone side rakh aur bata step 1 shuru kara kya?",
    "hinglish": "Oye, LOCK IN accountability call — doomscrolling band kar aur bata pehla step hua kya?",
    "hindi": "नमस्ते, यह LOCK IN चेक-इन कॉल है — क्या आपने अपना पहला स्टेप शुरू कर दिया?",
    "english": "Hey, LOCK IN accountability check-in — drop the distractions and tell me if step 1 is live.",
    "kannada": "ಹಾಯ್ ಮಚ್ಚಾ, LOCK IN ಚೆಕ್-ಇನ್ ಕಾಲ್ — ಫೋನ್ ಪಕ್ಕಕ್ಕಿಟ್ಟು ಸ್ಟೆಪ್ 1 ಶುರು ಮಾಡಿದ್ಯಾ ಹೇಳು!",
    "malayalam": "ഹായ് മച്ചാനേ, LOCK IN ചെക്ക്-ഇൻ കോൾ — ഫോൺ മാറ്റിവെച്ച് സ്റ്റെಪ್ 1 തുടങ്ങിയോ എന്ന് പറയൂ!",
    "telugu": "హాయ్ మావా, LOCK IN చెక్-ఇన్ కాల్ — ఫోన్ పక్కన పెట్టి స్టెప్ 1 స్టార్ట్ చేశావా చెప్పు!",
}


def get_agent_status() -> Dict[str, Any]:
    """Report Samvaad configuration status without ever leaking secret values."""
    missing = [name for name in REQUIRED_ENV_VARS if not (os.environ.get(name) or "").strip()]
    use_mock_flag = (os.environ.get("USE_MOCK_SARVAM") or "").strip().lower() in {"1", "true", "yes"}
    configured = len(missing) == 0 and not use_mock_flag

    return {
        "platform": "Sarvam Voice Agents (Samvaad)",
        "configured": configured,
        "mode": "ready_for_sdk" if configured else "mock_skeleton",
        "missing_env": missing,
        "auth_header": "X-API-Key",
        "python_sdk": "sarvam-conv-ai-sdk",
        "web_sdk": "@sarvam/voice-agents-sdk/browser",
        "embed_widget": "@sarvam/voice-agents-embed",
        "models": {
            "stt": "saaras:v4",
            "llm": "sarvam-105b-conversations",
            "tts": "bulbul:v4-flash",
        },
        "service_urls": SAMVAAD_SERVICE_URLS,
        "skeleton": True,
    }


def build_agent_blueprint(
    *,
    character: Character = "male",
    language: Language = "hyderabadi",
    roast_tier: RoastTier = "clean",
    task: str = "Study RAG embeddings",
    bot_state: str = "Performative Bot",
) -> Dict[str, Any]:
    """Build a Sarvam Voice Agents (Samvaad) accountability agent blueprint."""
    speaker = resolve_speaker(None, character, language)
    locale = bulbul_language_code(language)
    persona = "sharp_funny" if character == "male" else "supportive_tough_love"
    clean_task = (task or "your delayed task").strip()[:240]

    system_prompt = (
        f"You are {bot_state}, the LOCK IN voice accountability agent (persona={persona}, "
        f"roast_tier={roast_tier}, language={language}). "
        f"The user's current delayed task is: '{clean_task}'. "
        "Keep every voice turn under 2 short sentences. Push them to start Step 1 immediately, "
        "verify progress with one quick Teach Back question, and never use slurs or hate speech."
    )

    tools = [
        {
            "name": "log_checkin_answer",
            "description": "Record whether the user started their task and award +3 momentum.",
            "parameters": {"started": "boolean", "note": "string"},
        },
        {
            "name": "trigger_focus_timer",
            "description": "Start a 25-minute LOCK IN focus timer in the web client.",
            "parameters": {"minutes": "integer (5-180)"},
        },
        {
            "name": "verify_teach_back",
            "description": "Evaluate a 30-second spoken Teach Back summary for card drop eligibility.",
            "parameters": {"summary": "string"},
        },
        {
            "name": "build_action_plan",
            "description": (
                "Turn any spoken goal (cooking plan, study sprint, workout, coding task) into "
                "prep/ingredients, 3 concrete steps, and a focus timer preset ready to start."
            ),
            "parameters": {"utterance": "string", "recommended_timer_minutes": "integer"},
        },
    ]

    python_snippet = (
        "from sarvam_conv_ai_sdk import AsyncSamvaadAgent, InteractionConfig, InteractionType, UserIdentifierType\n\n"
        "agent = AsyncSamvaadAgent(\n"
        '    api_key=os.environ["SARVAM_VOICE_AGENT_API_KEY"],\n'
        '    org_id=os.environ["SARVAM_ORG_ID"],\n'
        '    workspace_id=os.environ["SARVAM_WORKSPACE_ID"],\n'
        '    app_id=os.environ["SARVAM_AGENT_APP_ID"],\n'
        '    user_identifier="lockin-user-01",\n'
        "    user_identifier_type=UserIdentifierType.CUSTOM,\n"
        "    interaction_config=InteractionConfig(\n"
        "        interaction_type=InteractionType.CALL,\n"
        "        sample_rate=16000,\n"
        f'        initial_language_name="{SAMVAAD_LANGUAGE_NAME[language]}",\n'
        "        agent_variables={\n"
        f'            "task": "{clean_task}",\n'
        f'            "bot_state": "{bot_state}",\n'
        f'            "roast_tier": "{roast_tier}",\n'
        "        },\n"
        "    ),\n"
        ")\n"
    )

    return {
        "agent_name": f"LOCK IN — {bot_state}",
        "platform": "Sarvam Voice Agents (Samvaad)",
        "persona": persona,
        "character": character,
        "language": language,
        "language_code": locale,
        "initial_language_name": SAMVAAD_LANGUAGE_NAME[language],
        "roast_tier": roast_tier,
        "speaker": speaker,
        "greeting": GREETING_BY_LANG[language],
        "system_prompt": system_prompt,
        "tools": tools,
        "models": {
            "stt": "saaras:v4",
            "llm": "sarvam-105b-conversations",
            "tts": "bulbul:v4-flash",
        },
        "python_sdk_snippet": python_snippet,
        "skeleton": True,
    }


def create_session_skeleton(
    *,
    user_id: str = "lockin-demo-user",
    character: Character = "male",
    language: Language = "hyderabadi",
    roast_tier: RoastTier = "clean",
    task: str = "Study RAG embeddings",
    bot_state: str = "Performative Bot",
) -> Dict[str, Any]:
    """Create a headless Samvaad session skeleton & mock accountability call preview.

    Production audio streaming should proxy PCM audio server-side via AsyncSamvaadAgent
    so SARVAM_VOICE_AGENT_API_KEY is never exposed to browsers.
    """
    status = get_agent_status()
    blueprint = build_agent_blueprint(
        character=character,
        language=language,
        roast_tier=roast_tier,
        task=task,
        bot_state=bot_state,
    )
    session_id = f"samvaad_skel_{uuid.uuid4().hex[:10]}"
    clean_task = (task or "your delayed task").strip()[:240]

    mock_turns: List[Dict[str, str]] = [
        {"role": "agent", "text": blueprint["greeting"]},
        {"role": "user", "text": f"Alright, opening {clean_task} right now."},
        {
            "role": "agent",
            "text": (
                "Solid. 25-minute timer armed — finish Step 1 before checking any notifications "
                "and I'll drop a Series 1 card when you pass Teach Back."
            ),
        },
    ]

    return {
        "session_id": session_id,
        "status": "mock_active",
        "configured": status["configured"],
        "missing_env": status["missing_env"],
        "sdk_package": "sarvam-conv-ai-sdk",
        "interaction_config": {
            "interaction_type": "CALL",
            "sample_rate": 16000,
            "user_identifier": (user_id or "lockin-demo-user")[:64],
            "user_identifier_type": "CUSTOM",
            "initial_language_name": blueprint["initial_language_name"],
            "speaker": blueprint["speaker"],
            "agent_variables": {
                "task": clean_task,
                "bot_state": bot_state,
                "roast_tier": roast_tier,
                "character": character,
                "language": language,
            },
        },
        "preview_transcript": mock_turns,
        "source": "mock",
        "skeleton": True,
    }


def _extract_duration_minutes(text: str, default: int) -> int:
    match = DURATION_RE.search(text)
    if not match:
        return default
    val = int(match.group(1))
    return max(5, min(120, val))


def _detect_plan_category(utterance: str) -> PlanCategory:
    low = utterance.lower()
    if any(
        k in low
        for k in (
            "cook",
            "recipe",
            "biryani",
            "paneer",
            "chicken",
            "pasta",
            "curry",
            "dinner",
            "lunch",
            "breakfast",
            "meal",
            "kitchen",
            "maggi",
            "noodle",
            "omelette",
            "egg",
            "dal",
            "roti",
            "salad",
            "sandwich",
            "bake",
            "khana",
            "खाना",
            "पका",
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
            "rice",
            "soup",
        )
    ):
        return "cooking"
    if any(
        k in low
        for k in ("code", "bug", "pr ", "pull request", "react", "python", "fastapi", "api", "frontend", "backend", "debug", "deploy", "git")
    ):
        return "coding"
    if any(k in low for k in ("workout", "gym", "run", "pushup", "stretch", "yoga", "cardio", "exercise")):
        return "fitness"
    if any(k in low for k in ("essay", "write", "report", "draft", "email", "resume", "blog", "paper")):
        return "writing"
    if any(k in low for k in ("study", "exam", "chapter", "notes", "rag", "dbms", "os ", "math", "quiz", "revise", "syllabus", "lecture")):
        return "study"
    if any(k in low for k in ("clean", "desk", "laundry", "grocery", "room", "organize", "pack")):
        return "errand"
    return "general"


def _cooking_plan_details(utterance: str, minutes: int) -> Dict[str, Any]:
    low = utterance.lower()
    prep_mins = max(5, round(minutes * 0.25))
    cook_mins = max(10, round(minutes * 0.55))
    finish_mins = max(5, minutes - prep_mins - cook_mins)
    subject = _extract_user_subject(utterance) or utterance.strip().rstrip(".!?")[:54]
    mentioned = _extract_mentioned_extras(utterance)
    extra_note = f" (with {', '.join(mentioned)})" if mentioned else ""

    if "biryani" in low:
        protein = "Paneer / Veg" if ("paneer" in low or "veg" in low) else "Chicken"
        return {
            "title": f"Hyderabadi {protein} Biryani — {minutes} Min Plan",
            "prep_items": [
                f"Basmati rice (1.5 cups, soaked 15 min) + {protein.lower()} (350g)",
                "2 sliced onions, ginger-garlic paste, curd/yogurt, mint & coriander",
                "Whole spices (cardamom, cloves, bay leaf), biryani masala, ghee/oil & salt",
                "Heavy-bottom pot or pressure cooker + tight lid for dum",
            ],
            "steps": [
                f"Prep & parboil ({prep_mins}m): wash & soak rice, chop onions/herbs, and marinate {protein.lower()} with yogurt & spices.",
                f"Sear & layer ({cook_mins}m): brown onions in ghee, cook {protein.lower()} 70%, layer half-cooked rice + mint + saffron/ghee on top.",
                f"Dum & plate ({finish_mins}m): seal lid on low flame for dum, rest 5 min, fluff gently, and wipe counter.",
            ],
        }
    if "paneer" in low:
        return {
            "title": f"{subject.title()} — {minutes} Min Plan",
            "prep_items": [
                "200g paneer cubes + 2 tomatoes + 1 onion + ginger-garlic paste",
                *([f"Your requested add-ins: {', '.join(mentioned)}"] if mentioned else []),
                "Butter/oil, cumin, haldi, red chilli powder, garam masala, kasuri methi",
                "Pan/kadhai, chopping board, knife & spatula",
            ],
            "steps": [
                f"Prep & chop ({prep_mins}m): cube paneer, dice onion/tomatoes, and measure all spices into one bowl.",
                f"Build masala ({cook_mins}m): saute onions & ginger-garlic golden, cook down tomatoes + spices, add water & paneer.",
                f"Simmer & serve ({finish_mins}m): finish with butter/kasuri methi, taste for salt, plate hot & rinse pan.",
            ],
        }
    if any(k in low for k in ("maggi", "noodle", "ramen")):
        extra_line = f"Your add-ins: {', '.join(mentioned)}" if mentioned else "Chopped onion, green chilli, peas/egg or cheese slice"
        return {
            "title": f"{subject.title()} — {minutes} Min Plan",
            "prep_items": [
                "1-2 packs noodles/Maggi + tastemaker sachet + 1.5 cups water",
                extra_line,
                "Small saucepan, fork/tongs & serving bowl ready",
            ],
            "steps": [
                f"Prep & boil ({prep_mins}m): chop add-ins{extra_note} for {subject} and bring water/oil up to heat.",
                f"Cook & season ({cook_mins}m): saute aromatics{extra_note}, drop in noodles + masala, and stir until glossy.",
                f"Plate & reset ({finish_mins}m): finish {subject} hot, plate up, and rinse the pan.",
            ],
        }
    if "pasta" in low:
        extra_line = f"Your pasta add-ins: {', '.join(mentioned)}" if mentioned else "Garlic, onion, veggies (bell pepper/corn/spinach) + sauce/seasoning"
        return {
            "title": f"{subject.title()} — {minutes} Min Kitchen Sprint",
            "prep_items": [
                "Pasta pack + salted water pot ready to boil",
                extra_line,
                "Olive oil/butter, chilli flakes, cheese or herbs to finish",
            ],
            "steps": [
                f"Boil & chop ({prep_mins}m): put salted water on high heat immediately; dice garlic and veggies{extra_note} while it heats.",
                f"Sauce & toss ({cook_mins}m): cook {subject} al dente, saute aromatics in pan, fold in sauce & splash of pasta water.",
                f"Plate & reset ({finish_mins}m): top with cheese/herbs, serve hot, and soak the pot before eating.",
            ],
        }
    if "egg" in low or "omelette" in low or "breakfast" in low:
        return {
            "title": f"High-Protein Breakfast — {minutes} Min Plan",
            "prep_items": [
                "2-3 eggs (or tofu/paneer scramble), bread/oats, salt & black pepper",
                "Chopped onion, green chilli, tomato, coriander & butter/oil",
                "Non-stick pan, whisk/fork & plate ready",
            ],
            "steps": [
                f"Chop & whisk ({prep_mins}m): finely dice veggies, whisk eggs with salt/pepper, and preheat pan on medium.",
                f"Cook & toast ({cook_mins}m): cook omelette/scramble until just set and toast bread side-by-side.",
                f"Plate & clean ({finish_mins}m): serve with water/chai and wash the pan right away.",
            ],
        }
    if "chicken" in low:
        return {
            "title": f"One-Pan Chicken Meal — {minutes} Min Plan",
            "prep_items": [
                "300g chicken pieces, lemon/curd, ginger-garlic paste, salt & spices",
                "1 onion, 2 tomatoes or mixed veggies, oil/ghee",
                "Deep skillet/kadhai + lid + rice or roti on the side",
            ],
            "steps": [
                f"Season & chop ({prep_mins}m): pat chicken dry, rub with spices/ginger-garlic, and slice onions & veggies.",
                f"Sear & simmer ({cook_mins}m): sear chicken on medium-high, add aromatics + cover until cooked through.",
                f"Finish & plate ({finish_mins}m): adjust seasoning, garnish with coriander/lemon, and clear the counter.",
            ],
        }

    if any(k in low for k in ("dal", "khichdi", "sambar", "rajma", "chole", "curry")):
        extra_line = f"Requested items: {', '.join(mentioned)}" if mentioned else "1 onion, 2 tomatoes, garlic, cumin seeds, turmeric & chilli powder"
        return {
            "title": f"{subject.title()} — {minutes} Min Plan",
            "prep_items": [
                f"Main base for {subject} (washed lentils/legumes + water + salt)",
                extra_line,
                "Pressure cooker/pot + small tadka pan with ghee/oil",
            ],
            "steps": [
                f"Wash & prep ({prep_mins}m): rinse base for {subject}, chop onion/tomato/garlic, and measure spices.",
                f"Simmer & tadka ({cook_mins}m): pressure-cook or simmer until tender, then temper cumin/garlic in hot ghee.",
                f"Combine & plate ({finish_mins}m): swirl tadka into {subject}, check salt/lemon, serve, and soak cooker.",
            ],
        }
    if any(k in low for k in ("dosa", "idli", "poha", "upma", "paratha", "roti", "sandwich", "wrap", "toast")):
        extra_line = f"Your fillings/sides: {', '.join(mentioned)}" if mentioned else "Oil/ghee/butter, salt, chilli, onion/chutney or cheese"
        return {
            "title": f"{subject.title()} — {minutes} Min Plan",
            "prep_items": [
                f"Core batter/bread/base ready for {subject}",
                extra_line,
                "Flat tawa/griddle or toaster + spatula & serving plate",
            ],
            "steps": [
                f"Prep station ({prep_mins}m): lay out fillings/chutney and preheat tawa/griddle on medium for {subject}.",
                f"Crisp & assemble ({cook_mins}m): cook {subject} until golden on both sides without rushing the heat.",
                f"Serve & tidy ({finish_mins}m): plate hot with your side/drink and wipe down the counter.",
            ],
        }

    extras_item = (
        f"Specific ingredients you mentioned: {', '.join(mentioned)}"
        if mentioned
        else f"Main ingredients & aromatics needed for {subject} (onion, garlic, salt, oil, spices)"
    )
    return {
        "title": f"Cooking Plan: {subject.title()} ({minutes}m)",
        "prep_items": [
            extras_item,
            "Oil/butter, salt, core spices & garnish laid out before turning on heat",
            f"Primary pan/pot, chopping board, knife & tasting spoon ready for {subject}",
        ],
        "steps": [
            f"Mise en place ({prep_mins}m): clear counter, wash & chop all ingredients for {subject}, and set spices within reach.",
            f"Active cook ({cook_mins}m): preheat pan, bloom aromatics, and cook {subject} on steady heat without checking your phone.",
            f"Taste, plate & reset ({finish_mins}m): check seasoning on {subject}, serve hot, and soak cookware right away.",
        ],
    }


def _extract_user_subject(utterance: str) -> str:
    """Strip polite filler and durations so the plan references the user's exact topic/dish."""
    text = re.sub(r"\s+", " ", (utterance or "").strip()).rstrip(".!?")
    text = re.sub(
        r"^(?:please\s+|bro\s+|hey\s+|can you\s+|could you\s+|help me\s+|i want to\s+|i need to\s+|let'?s\s+|make me\s+|build me\s+|give me\s+|create\s+|plan\s+)+",
        "",
        text,
        flags=re.IGNORECASE,
    )
    text = re.sub(
        r"^(?:a\s+|an\s+|my\s+|some\s+|quick\s+|fast\s+|easy\s+)+",
        "",
        text,
        flags=re.IGNORECASE,
    )
    text = re.sub(
        r"\b(?:for\s+|in\s+)?\d{1,3}\s*(?:minutes?|mins?|m|hours?|hrs?|h)\b",
        "",
        text,
        flags=re.IGNORECASE,
    )
    text = re.sub(
        r"\b(?:cooking plan|study plan|workout plan|coding plan|action plan|plan)\b",
        "",
        text,
        flags=re.IGNORECASE,
    )
    text = re.sub(r"\s+", " ", text).strip(" ,:-")
    return text[:56]


def _extract_mentioned_extras(utterance: str) -> List[str]:
    """Pull out explicit ingredients/details after 'with' or 'using' so user words appear in prep."""
    m = re.search(r"\b(?:with|using|and add)\s+([^.!?]{3,80})", utterance, flags=re.IGNORECASE)
    if not m:
        return []
    raw_parts = re.split(r",|\band\b|\+", m.group(1), flags=re.IGNORECASE)
    cleaned = [p.strip(" .,-") for p in raw_parts if len(p.strip(" .,-")) >= 2]
    return cleaned[:4]


def _deterministic_agent_plan(
    utterance: str,
    category: PlanCategory,
    language: str,
    bot_state: str,
) -> Dict[str, Any]:
    clean_goal = utterance.strip()[:240]
    default_minutes = {
        "cooking": 30,
        "study": 25,
        "coding": 35,
        "writing": 25,
        "fitness": 20,
        "errand": 15,
        "general": 25,
    }[category]
    minutes = _extract_duration_minutes(clean_goal, default_minutes)
    first = first_step_done(clean_goal, language)

    if category == "cooking":
        details = _cooking_plan_details(clean_goal, minutes)
        prep_label = "Ingredients & Kitchen Prep"
        reply_by_lang = {
            "hyderabadi": f"Hau bhai! {bot_state} ne tera {minutes}-min cooking plan ready kar diya — phone side rakh aur chulha on kar!",
            "hinglish": f"Done bhai! {minutes}-min cooking plan ready hai — prep check kar aur Start daba ke kitchen mein lock in kar!",
            "hindi": f"बढ़िया! तुम्हारा {minutes} मिनट का कुकिंग प्लान तैयार है — सामग्री चेक करो और अभी शुरू करो!",
            "english": f"Locked in! I built your {minutes}-minute cooking plan with ingredients, prep, and timed steps — hit Start and let's cook.",
            "kannada": f"ಸೂಪರ್ ಮಚ್ಚಾ! ನಿಮ್ಮ {minutes} ನಿಮಿಷದ ಕುಕಿಂಗ್ ಪ್ಲಾನ್ ರೆಡಿ — ಪದಾರ್ಥ ಚೆಕ್ ಮಾಡಿ ಈಗಲೇ Start ಒತ್ತಿ!",
            "malayalam": f"അടിപൊളി! നിങ്ങളുടെ {minutes} മിനിറ്റ് കുക്കിംഗ് പ്ലാൻ റെഡി — ചേരുവകൾ നോക്കി ഇപ്പോൾ തന്നെ Start അമർത്തൂ!",
            "telugu": f"సూపర్ మావా! నీ {minutes} నిమిషాల కుకింగ్ ప్లాన్ రెడీ — పదార్థాలు చెక్ చేసి ఇప్పుడే Start నొక్కు!",
        }
    elif category == "coding":
        subject = _extract_user_subject(clean_goal) or clean_goal[:52]
        details = {
            "title": f"Coding Sprint: {subject} ({minutes}m)",
            "prep_items": [
                f"Open only the exact files/branch for '{subject}' + close social tabs",
                f"Write a 1-line acceptance check for '{subject}'",
                "Run existing test suite once to confirm baseline",
            ],
            "steps": [
                f"Scope & isolate (5m): open the target files for '{subject}' and lock your definition of done.",
                f"Build '{subject}' ({max(10, minutes - 10)}m): ship the smallest working diff without refactoring unrelated code.",
                f"Verify & commit (5m): test '{subject}', run lint, inspect git diff, and commit.",
            ],
        }
        prep_label = "Dev Environment Setup"
        reply_by_lang = {
            "hyderabadi": f"Scene set hai dost! {minutes}-min coding sprint ready — tabs band kar aur Start maar.",
            "hinglish": f"Coding plan ready hai ({minutes}m) — distraction tabs band kar aur Start daba!",
            "hindi": f"{minutes} मिनट का कोडिंग स्प्रिंट तैयार है — फ़ालतू टैब बंद करो और शुरू करो!",
            "english": f"Your {minutes}-minute coding sprint is mapped out. Close extra tabs, hit Start, and ship the diff.",
            "kannada": f"ನಿಮ್ಮ {minutes} ನಿಮಿಷದ ಕೋಡಿಂಗ್ ಸ್ಪ್ರಿಂಟ್ ರೆಡಿ — ಬೇಡದ ಟ್ಯಾಬ್ ಕ್ಲೋಸ್ ಮಾಡಿ Start ಒತ್ತಿ!",
            "malayalam": f"നിങ്ങളുടെ {minutes} മിനിറ്റ് കോഡിംഗ് സ്പ്രിന്റ് റെഡി — അനാവശ്യ ടാബുകൾ അടച്ച് Start അമർത്തൂ!",
            "telugu": f"నీ {minutes} నిమిషాల కోడింగ్ స్ప్రింట్ రెడీ — అనవసర ట్యాబ్స్ క్లోజ్ చేసి Start నొక్కు!",
        }
    elif category == "fitness":
        subject = _extract_user_subject(clean_goal) or clean_goal[:50]
        details = {
            "title": f"Workout: {subject} ({minutes}m)",
            "prep_items": [
                "Water bottle filled + clear floor space / mat",
                "Shoes on + phone on Do Not Disturb (music only)",
                f"Target focus set: {subject}",
            ],
            "steps": [
                "Warm-up (3m): arm circles, hip openers, and light jumping jacks to raise heart rate.",
                f"Main block — {subject} ({max(10, minutes - 6)}m): complete 3 focused rounds with 45s rest between sets.",
                "Cool-down (3m): stretch tight muscles, hydrate, and log your finished workout.",
            ],
        }
        prep_label = "Workout Setup"
        reply_by_lang = {
            "hyderabadi": f"Chalo bhai, {minutes}-min workout plan ready — water bottle utha aur shuru ho ja!",
            "hinglish": f"{minutes}-min workout plan ready hai — excuses band kar aur Start daba!",
            "hindi": f"{minutes} मिनट का वर्कआउट प्लान तैयार है — पानी की बोतल रखो और शुरू करो!",
            "english": f"{minutes}-minute workout ready. Fill your water bottle, tap Start, and get moving.",
            "kannada": f"{minutes} ನಿಮಿಷದ ವರ್ಕೌಟ್ ಪ್ಲಾನ್ ರೆಡಿ — ನೀರಿನ ಬಾಟಲ್ ಹಿಡಿದು Start ಒತ್ತಿ!",
            "malayalam": f"{minutes} മിനിറ്റ് വർക്കൗട്ട് പ്ലാൻ റെഡി — വെള്ളക്കുപ്പി എടുത്ത് Start അമർത്തൂ!",
            "telugu": f"{minutes} నిమిషాల వర్కౌట్ ప్లాన్ రెడీ — వాటర్ బాటిల్ తీసుకుని Start నొక్కు!",
        }
    elif category == "study":
        subject = _extract_user_subject(clean_goal) or clean_goal[:52]
        details = {
            "title": f"Study Plan: {subject} ({minutes}m)",
            "prep_items": [
                f"Open notes/PDF for '{subject}' + blank sheet for active recall",
                "Phone face-down in another room (zero reels)",
                f"Lock strictly to '{subject}' — no syllabus hopping",
            ],
            "steps": [
                f"Active read (10m): study the core section of '{subject}' and mark only key definitions/formulas.",
                f"Recall '{subject}' ({max(8, minutes - 15)}m): write 5 bullet points or solve 3 questions from memory without peeking.",
                f"Teach Back check (5m): explain '{subject}' out loud in 30 seconds to cement it.",
            ],
        }
        prep_label = "Study Setup & Materials"
        reply_by_lang = {
            "hyderabadi": f"Hau! {minutes}-min study plan ready hai — phone door rakh aur Start maar ke padhai shuru kar.",
            "hinglish": f"Tera {minutes}-min study plan ready hai — Start daba aur bina phone dekhe complete kar!",
            "hindi": f"तुम्हारा {minutes} मिनट का स्टडी प्लान तैयार है — फ़ोन दूर रखो और अभी शुरू करो!",
            "english": f"Your {minutes}-minute active-recall study plan is ready. Tap Start to arm the timer and checklist.",
            "kannada": f"ನಿಮ್ಮ {minutes} ನಿಮಿಷದ ಸ್ಟಡಿ ಪ್ಲಾನ್ ರೆಡಿ — ಫೋನ್ ದೂರ ಇಟ್ಟು ಈಗಲೇ Start ಒತ್ತಿ!",
            "malayalam": f"നിങ്ങളുടെ {minutes} മിനിറ്റ് സ്റ്റഡി പ്ലാൻ റെഡി — ഫോൺ മാറ്റിവെച്ച് Start അമർത്തൂ!",
            "telugu": f"నీ {minutes} నిమిషాల స్టడీ ప్లాన్ రెడీ — ఫోన్ పక్కన పెట్టి ఇప్పుడే Start నొక్కు!",
        }
    elif category == "writing":
        subject = _extract_user_subject(clean_goal) or clean_goal[:52]
        details = {
            "title": f"Writing Plan: {subject} ({minutes}m)",
            "prep_items": [
                f"Blank doc open titled '{subject}' with a 3-bullet outline",
                "Reference links open in 1 tab only",
                "Editing turned OFF until draft is done",
            ],
            "steps": [
                f"Outline '{subject}' (4m): jot 3 headings for opening, core points, and closing.",
                f"Draft '{subject}' ({max(10, minutes - 9)}m): write straight through without backspacing or polishing.",
                f"Polish & ship '{subject}' (5m): trim fluff, verify clarity, and save/send.",
            ],
        }
        prep_label = "Writing Setup"
        reply_by_lang = {
            "hyderabadi": f"Ugly draft likhna shuru kar dost! {minutes}-min writing plan ready — Start daba.",
            "hinglish": f"{minutes}-min writing plan ready hai — pehle rough draft likh, editing baad mein!",
            "hindi": f"{minutes} मिनट का राइटिंग प्लान तैयार है — पहले रफ़ ड्राफ़्ट लिखो, एडिटिंग बाद में!",
            "english": f"Mapped out a {minutes}-minute write-first, edit-second plan. Hit Start and get the ugly draft down.",
            "kannada": f"{minutes} ನಿಮಿಷದ ರೈಟಿಂಗ್ ಪ್ಲಾನ್ ರೆಡಿ — ಮೊದಲು ರಫ್ ಡ್ರಾಫ್ಟ್ ಬರೆಯಿರಿ, Start ಒತ್ತಿ!",
            "malayalam": f"{minutes} മിനിറ്റ് റൈറ്റിംഗ് പ്ലാൻ റെഡി — ആദ്യം റഫ് ഡ്രാഫ്റ്റ് എഴുതൂ, Start അമർത്തൂ!",
            "telugu": f"{minutes} నిమిషాల రైటింగ్ ప్లాన్ రెడీ — ముందు రఫ్ డ్రాఫ్ట్ రాయి, Start నొక్కు!",
        }
    else:
        subject = _extract_user_subject(clean_goal) or clean_goal[:54]
        details = {
            "title": f"Action Plan: {subject} ({minutes}m)",
            "prep_items": [
                "Clear distractions & put phone on Do Not Disturb",
                f"Gather the exact items/tools needed for '{subject}'",
                f"Commit to a single uninterrupted {minutes}-minute block",
            ],
            "steps": [
                f"Kickoff '{subject}' (5m): start the smallest tangible first piece immediately.",
                f"Core push on '{subject}' ({max(10, minutes - 10)}m): execute straight through without switching tasks.",
                f"Wrap & verify '{subject}' (5m): review what is done, tidy up, and claim your aura.",
            ],
        }
        prep_label = "Quick Prep Checklist"
        reply_by_lang = {
            "hyderabadi": f"Plan set hai bhai! {minutes}-min Lock In block ready — Start daba aur khel khatam kar.",
            "hinglish": f"Tera {minutes}-min action plan ready hai — Start daba aur turant shuru kar!",
            "hindi": f"तुम्हारा {minutes} मिनट का एक्शन प्लान तैयार है — अभी शुरू करो!",
            "english": f"I turned what you said into a {minutes}-minute action plan. Hit Start to load the checklist and timer.",
            "kannada": f"ನಿಮ್ಮ {minutes} ನಿಮಿಷದ ಲಾಕ್ ಇನ್ ಪ್ಲಾನ್ ರೆಡಿ — ಈಗಲೇ Start ಒತ್ತಿ ಮುಗಿಸಿ!",
            "malayalam": f"നിങ്ങളുടെ {minutes} മിനിറ്റ് ലോക്ക് ഇൻ പ്ലാൻ റെഡി — ഇപ്പോൾ തന്നെ Start അമർത്തൂ!",
            "telugu": f"నీ {minutes} నిమిషాల లాక్ ఇన్ ప్లాన్ రెడీ — ఇప్పుడే Start నొక్కి పూర్తి చేయి!",
        }

    return {
        "plan_id": f"plan_{uuid.uuid4().hex[:10]}",
        "utterance": clean_goal,
        "title": details["title"],
        "category": category,
        "agent_reply": reply_by_lang[language],
        "prep_label": prep_label,
        "prep_items": details["prep_items"],
        "steps": details["steps"][:3],
        "first_step_done": first["action"],
        "recommended_timer_minutes": minutes,
        "agent_actions": [
            {
                "tool": "load_checklist",
                "label": f"Load {len(details['steps'][:3])} timed steps + {len(details['prep_items'])} prep items",
                "args": {"steps_count": len(details["steps"][:3]), "prep_count": len(details["prep_items"])},
            },
            {
                "tool": "set_timer",
                "label": f"Set Focus Timer to {minutes} min",
                "args": {"minutes": minutes},
            },
            {
                "tool": "start_session",
                "label": "Start Lock In timer immediately",
                "args": {"auto_start_timer": True},
            },
        ],
        "language": language,
        "source": "mock",
    }


def build_agentic_plan(
    *,
    utterance: str,
    character: Character = "male",
    language: Language = "hyderabadi",
    roast_tier: RoastTier = "clean",
    bot_state: str = "Performative Bot",
) -> Dict[str, Any]:
    """Turn what the user says (cooking plan, study sprint, workout, coding, etc.)
    into an executable agent plan with prep/ingredients, 3 concrete steps, timer, and tool actions.
    Uses Sarvam 105B when configured; falls back cleanly to the deterministic planner in mock mode.
    """
    lang = normalize_language(language)
    clean_goal = (utterance or "").strip()[:300]
    category = _detect_plan_category(clean_goal)
    fallback = _deterministic_agent_plan(clean_goal, category, lang, bot_state)

    if is_mock_mode():
        return fallback

    try:
        from sarvamai import SarvamAI

        client = SarvamAI(api_subscription_key=resolve_sarvam_api_key(), timeout=30)
        prompt = (
            f"You are {bot_state}, an energetic agentic LOCK IN co-pilot ({character}, roast_tier={roast_tier}). "
            f"The user asked: '{clean_goal}'. Detected category: {category}. "
            f"Reply in {lang} (Roman script for hyderabadi/hinglish/english; native script for hindi/kannada/malayalam/telugu). "
            "Build a practical, concrete plan they can start immediately. If it is a cooking plan, list actual "
            "ingredients & kitchen prep in prep_items and 3 timed cooking steps in steps. "
            "Return ONLY valid JSON with keys: "
            '{"title":"short title","agent_reply":"1-2 upbeat sentences","prep_label":"e.g. Ingredients & Prep",'
            '"prep_items":["3 to 4 crisp items"],"steps":["step 1","step 2","step 3"],'
            '"first_step_done":"1 immediate action","recommended_timer_minutes":30}'
        )
        resp = client.chat.completions(
            messages=[
                {"role": "system", "content": prompt},
                {"role": "user", "content": clean_goal},
            ],
            model="sarvam-105b-conversations",
            max_tokens=600,
        )
        raw = (resp.choices[0].message.content or "").strip()
        raw = re.sub(r"^```(?:json)?\s*", "", raw)
        raw = re.sub(r"\s*```$", "", raw)
        start, end = raw.find("{"), raw.rfind("}")
        if start == -1 or end <= start:
            raise ValueError("no JSON object in agentic plan response")
        data = json.loads(raw[start : end + 1])
        steps = [str(s).strip() for s in data.get("steps", []) if str(s).strip()][:3]
        prep_items = [str(p).strip() for p in data.get("prep_items", []) if str(p).strip()][:5]
        minutes = int(data.get("recommended_timer_minutes") or fallback["recommended_timer_minutes"])
        minutes = max(5, min(120, minutes))
        if len(steps) < 3 or not data.get("agent_reply"):
            raise ValueError("incomplete live agent plan")
        return {
            **fallback,
            "title": str(data.get("title") or fallback["title"]).strip()[:120],
            "agent_reply": str(data["agent_reply"]).strip()[:360],
            "prep_label": str(data.get("prep_label") or fallback["prep_label"]).strip()[:60],
            "prep_items": prep_items or fallback["prep_items"],
            "steps": steps,
            "first_step_done": str(data.get("first_step_done") or fallback["first_step_done"]).strip()[:200],
            "recommended_timer_minutes": minutes,
            "agent_actions": [
                {
                    "tool": "load_checklist",
                    "label": f"Load {len(steps)} timed steps + {len(prep_items or fallback['prep_items'])} prep items",
                    "args": {"steps_count": len(steps), "prep_count": len(prep_items or fallback["prep_items"])},
                },
                {
                    "tool": "set_timer",
                    "label": f"Set Focus Timer to {minutes} min",
                    "args": {"minutes": minutes},
                },
                {
                    "tool": "start_session",
                    "label": "Start Lock In timer immediately",
                    "args": {"auto_start_timer": True},
                },
            ],
            "source": "sarvam-105b-conversations",
        }
    except Exception as exc:
        logger.warning("Agentic plan live Sarvam call failed; using deterministic fallback: %s", exc)
        return fallback


def _sse(event: str, payload: Dict[str, Any]) -> str:
    return f"event: {event}\ndata: {json.dumps(payload, ensure_ascii=False)}\n\n"


def stream_agentic_plan(
    *,
    utterance: str,
    character: Character = "male",
    language: Language = "hyderabadi",
    roast_tier: RoastTier = "clean",
    bot_state: str = "Performative Bot",
) -> Iterator[str]:
    """Stream an agentic plan over Server-Sent Events (SSE) so the UI updates live."""
    clean_goal = (utterance or "").strip()[:300]
    category = _detect_plan_category(clean_goal)
    mode_label = "Sarvam 105B (Live)" if not is_mock_mode() else "Smart Planner (Zero-Credit)"

    yield _sse("status", {"stage": "hearing", "message": f"Heard: “{clean_goal}”"})
    yield _sse(
        "status",
        {"stage": "analyzing", "message": f"Detected {category} plan · drafting via {mode_label}…"},
    )

    plan = build_agentic_plan(
        utterance=clean_goal,
        character=character,
        language=language,
        roast_tier=roast_tier,
        bot_state=bot_state,
    )

    yield _sse(
        "meta",
        {
            "plan_id": plan["plan_id"],
            "title": plan["title"],
            "category": plan["category"],
            "agent_reply": plan["agent_reply"],
            "prep_label": plan["prep_label"],
            "recommended_timer_minutes": plan["recommended_timer_minutes"],
            "source": plan["source"],
        },
    )

    for idx, item in enumerate(plan["prep_items"]):
        yield _sse("prep", {"index": idx, "item": item})
        time.sleep(0.05)

    for idx, step in enumerate(plan["steps"]):
        yield _sse("step", {"index": idx, "step": step})
        time.sleep(0.06)

    yield _sse("plan", plan)
    yield _sse("done", {"plan_id": plan["plan_id"], "source": plan["source"]})
