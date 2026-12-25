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

import os
import uuid
from typing import Any, Dict, List, Literal

from backend.services.sarvam_tts import bulbul_language_code, resolve_speaker

Language = Literal["hyderabadi", "hinglish", "hindi", "english"]
Character = Literal["male", "female"]
RoastTier = Literal["clean", "mild", "unfiltered"]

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
}

GREETING_BY_LANG: Dict[Language, str] = {
    "hyderabadi": "Hau bhai, LOCK IN check-in call hai — phone side rakh aur bata step 1 shuru kara kya?",
    "hinglish": "Oye, LOCK IN accountability call — doomscrolling band kar aur bata pehla step hua kya?",
    "hindi": "नमस्ते, यह LOCK IN चेक-इन कॉल है — क्या आपने अपना पहला स्टेप शुरू कर दिया?",
    "english": "Hey, LOCK IN accountability check-in — drop the distractions and tell me if step 1 is live.",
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
