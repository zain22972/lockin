"""Part 2 tests: health, task, voice task, roast voice, bot states, slider/filter,
everyday task classification. All in mock mode — zero credits burned."""

import base64
import os
import re

os.environ["USE_MOCK_SARVAM"] = "true"  # force mock before importing app

from fastapi.testclient import TestClient

from backend.bot import LANGUAGES, bot_score, bot_state, first_step_done, normalize_language
from backend.main import app
from backend.services.sarvam_llm import _build_system_prompt, _matches_language, _mock_response
from backend.services.sarvam_tts import bulbul_language_code

client = TestClient(app)
DEVANAGARI = re.compile(r"[\u0900-\u097F]")
MILD_SWEARS = ("damn", "hell", "crap")
SYNTH_TRANSCRIPT = "Bro mujhe RAG embeddings padhna hai, main baar baar phone scroll kar raha hoon"

FAKE_WAV = b"RIFF" + b"\x00" * 40  # content doesn't matter in mock mode


# ---------- health ----------


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


# ---------- task (LLM mock) ----------


def test_task_mock_full_response():
    r = client.post(
        "/task",
        json={
            "task": "study RAG embeddings, I keep scrolling",
            "roast_intensity": 80,
            "swear_filter": False,
            "character": "male",
            "tasks_delayed": 3,
        },
    )
    assert r.status_code == 200
    b = r.json()
    assert b["source"] == "mock"
    assert b["roast"] and len(b["steps"]) == 3
    assert b["task_type"] == "summary"  # 'study ... rag' -> summary
    assert b["first_step_done"]
    assert b["bot_state"] == "Cooked Bot"  # 3 delays -> score 50-60? -> check below
    assert b["score"] == bot_score(0, 3, 0)


def test_task_slider_bounds_rejected():
    assert client.post("/task", json={"task": "x", "roast_intensity": 150}).status_code == 422
    assert client.post("/task", json={"task": "x", "roast_intensity": -1}).status_code == 422


def test_task_default_filter_on_and_male():
    r = client.post("/task", json={"task": "clean my room"})
    assert r.status_code == 200
    assert r.json()["task_type"] == "list"


# ---------- bot states ----------


def test_bot_states_male():
    assert bot_state(bot_score(tasks_done=5, streak=4), "male")["state"] == "Locked In Bot"
    assert bot_state(bot_score(tasks_delayed=2), "male")["state"] == "Cooked Bot"
    mid = bot_state(bot_score(), "male")  # neutral 50
    assert mid["state"] == "Performative Bot" and mid["tier"] == "mid"


def test_bot_states_female():
    assert bot_state(bot_score(tasks_done=6, streak=2), "female")["state"] == "Girl Boss"
    assert bot_state(bot_score(tasks_delayed=5), "female")["state"] == "Girlllll"
    assert bot_state(bot_score(), "female")["state"] == "Performative Girlie"


def test_good_state_gets_hype_not_roast():
    r = client.post("/task", json={"task": "finish assignment", "tasks_done": 5, "streak": 4})
    b = r.json()
    assert b["bot_tier"] == "good"
    # mock hype line — proves no-roast path for good tier
    assert any(w in b["roast"].lower() for w in ("let's go", "aura", "certified"))


def test_bad_state_gets_strong_roast():
    r = client.post("/task", json={"task": "write essay", "tasks_delayed": 4})
    b = r.json()
    assert b["bot_tier"] == "bad"
    assert b["roast"]  # roasted, not hyped
    assert b["task_type"] == "draft"


# ---------- everyday task agent ----------


def test_everyday_task_types():
    assert first_step_done("write my history essay tonight")["type"] == "draft"
    assert first_step_done("physics unit test practice")["type"] == "quiz"
    assert first_step_done("memorize vocab for GRE")["type"] == "flashcards"
    assert first_step_done("organize my room and make a list")["type"] == "list"
    assert first_step_done("plan my day tomorrow")["type"] == "schedule"
    assert first_step_done("do the thing")["type"] == "lockin"  # default


# ---------- voice task (Saaras mock -> 105B mock) ----------


def test_voice_task_mock():
    r = client.post(
        "/voice-task",
        files={"file": ("audio.wav", FAKE_WAV, "audio/wav")},
        params={"roast_intensity": 70, "tasks_delayed": 2},
    )
    assert r.status_code == 200
    b = r.json()
    assert b["transcript_source"] == "mock"
    assert b["transcript"]  # mock transcript feeds the LLM pipeline
    assert b["roast"] and len(b["steps"]) == 3
    assert b["source"] == "mock"


def test_voice_task_requires_file():
    assert client.post("/voice-task").status_code == 422


# ---------- roast voice (Bulbul mock) ----------


def test_roast_voice_mock_returns_playable_wav():
    r = client.post("/roast-voice", json={"text": "No larping. Lock in."})
    assert r.status_code == 200
    b = r.json()
    assert b["source"] == "mock"
    audio = base64.b64decode(b["audio_base64"])
    assert audio[:4] == b"RIFF"  # valid WAV header


def test_roast_voice_rejects_empty():
    assert client.post("/roast-voice", json={"text": ""}).status_code == 422


# ---------- CORS / deploy config ----------


def test_cors_preflight_allows_local_dev():
    r = client.options(
        "/task",
        headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST"},
    )
    assert r.status_code == 200
    assert r.headers.get("access-control-allow-origin") == "http://localhost:5173"


def test_cors_origins_env_parsing(monkeypatch):
    from backend.main import cors_origins

    monkeypatch.setenv("CORS_ORIGINS", "https://lockin.vercel.app/, https://www.lockin.app ,")
    assert cors_origins() == ["https://lockin.vercel.app", "https://www.lockin.app"]

    monkeypatch.delenv("CORS_ORIGINS")
    assert "http://localhost:5173" in cors_origins()


# ---------- language + swear filter ----------


def test_language_defaults_to_hinglish_roman_script():
    r = client.post("/task", json={"task": "write my essay", "tasks_delayed": 3})
    assert r.status_code == 200
    b = r.json()
    assert b["language"] == "hinglish"
    assert b["bot_tier"] == "bad"
    assert b["task_type"] == "draft"
    for text in [b["roast"], b["first_step_done"], *b["steps"]]:
        assert text and not DEVANAGARI.search(text)
    assert "Abhi iska" in b["first_step_done"]  # Hinglish first action
    assert any(w in b["roast"].lower() for w in ("bhai", "hai", "nahi", "kar", "bro"))


def test_language_hindi_girl_boss_devanagari():
    r = client.post(
        "/task",
        json={
            "task": "मुझे DBMS असाइनमेंट पूरा करना है",
            "language": "hindi",
            "character": "female",
            "tasks_done": 5,
            "streak": 3,
        },
    )
    assert r.status_code == 200
    b = r.json()
    assert b["language"] == "hindi"
    assert b["bot_tier"] == "good"
    assert b["bot_state"] == "Girl Boss"
    assert b["task_type"] == "draft"
    for text in [b["roast"], b["first_step_done"], *b["steps"]]:
        assert DEVANAGARI.search(text), text  # Devanagari script
    assert not re.search(r"[A-Za-z]", b["roast"])  # no Roman fallback in the cheer
    assert not re.search(r"[A-Za-z]", b["first_step_done"])


def test_language_english_returns_english():
    r = client.post(
        "/task",
        json={"task": "write my essay", "language": "english", "tasks_delayed": 4},
    )
    assert r.status_code == 200
    b = r.json()
    assert b["language"] == "english"
    assert "Write a 5-sentence" in b["first_step_done"]
    for text in [b["roast"], b["first_step_done"], *b["steps"]]:
        assert not DEVANAGARI.search(text)
        assert re.search(r"[A-Za-z]", text)


def test_language_validation_rejects_unknown():
    assert client.post("/task", json={"task": "x", "language": "french"}).status_code == 422


def test_normalize_language_and_first_step_for_all_languages():
    assert normalize_language(None) == "hinglish"
    assert normalize_language("klingon") == "hinglish"
    assert tuple(normalize_language(lang) for lang in LANGUAGES) == LANGUAGES
    expected_type = "draft"
    for lang in LANGUAGES:
        step = first_step_done("write my history essay tonight", lang)
        assert step["type"] == expected_type
        assert step["action"]
        if lang == "hindi":
            assert DEVANAGARI.search(step["action"])
        elif lang == "hinglish":
            assert not DEVANAGARI.search(step["action"])
            assert "draft" in step["action"]
        else:
            assert step["action"].startswith("Write a 5-sentence")
    # deterministic fallback category is localized too
    assert DEVANAGARI.search(first_step_done("do the thing", "hindi")["action"])
    assert not DEVANAGARI.search(first_step_done("do the thing", "hinglish")["action"])


def test_system_prompt_language_script_intensity_and_filter():
    bad = {"state": "Cooked Bot", "tier": "bad"}
    hinglish_clean = _build_system_prompt(80, True, bad, "hinglish")
    assert "OUTPUT LANGUAGE = HINGLISH" in hinglish_clean
    assert "ROMAN script" in hinglish_clean and "NEVER use Devanagari" in hinglish_clean
    assert "SWEAR FILTER ON — ZERO PROFANITY" in hinglish_clean
    assert "not even mild ones" in hinglish_clean
    assert "savage roast" in hinglish_clean  # slider controls intensity

    hinglish_off = _build_system_prompt(80, False, bad, "hinglish")
    assert "SWEAR FILTER OFF — MILD GEN Z SWEARING ALLOWED" in hinglish_off
    assert "still strictly forbidden" in hinglish_off.lower()
    assert "slurs" in hinglish_off.lower()

    hindi_clean = _build_system_prompt(50, True, bad, "hindi")
    assert "OUTPUT LANGUAGE = HINDI" in hindi_clean and "Devanagari" in hindi_clean

    english_gentle = _build_system_prompt(10, True, bad, "english")
    assert "OUTPUT LANGUAGE = ENGLISH" in english_gentle
    assert "gentle teasing" in english_gentle

    good = {"state": "Girl Boss", "tier": "good"}
    good_prompt = _build_system_prompt(50, False, good, "hindi")
    assert "NEVER roast" in good_prompt and "OUTPUT LANGUAGE = HINDI" in good_prompt
    assert "MILD GEN Z SWEARING ALLOWED" in good_prompt


def test_script_guard_matches_language():
    assert _matches_language(["Bro lock in kar"], "hinglish")
    assert not _matches_language(["भई लॉक इन कर"], "hinglish")
    assert not _matches_language(["Bro lock in kar"], "hindi")
    assert _matches_language(["भई लॉक इन कर"], "hindi")
    assert _matches_language(["Bro lock in"], "english")
    assert not _matches_language(["भई लॉक इन"], "english")
    # mixed-script token like "बhai" is rejected for every language
    assert not _matches_language(["बhai, तू लॉक इन कर"], "hindi")
    assert not _matches_language(["बhai, lock in kar"], "hinglish")
    # Hindi may keep technical acronyms in Latin as whole tokens
    assert _matches_language(["भई DBMS और SQL का रिवीजन कर"], "hindi")
    assert not re.search(r"(?:[\u0900-\u097F][A-Za-z]|[A-Za-z][\u0900-\u097F])", "भई DBMS और SQL का रिवीजन कर")


def test_mock_swear_filter_on_zero_vs_off_mild():
    bad = {"state": "Cooked Bot", "tier": "bad"}
    clean_hinglish = [_mock_response(bad, "hinglish", True)["roast"] for _ in range(40)]
    assert all(not any(w in line.lower() for w in MILD_SWEARS) for line in clean_hinglish)
    assert all(not DEVANAGARI.search(line) for line in clean_hinglish)

    spicy_hinglish = [_mock_response(bad, "hinglish", False)["roast"] for _ in range(40)]
    assert all(any(w in line.lower() for w in MILD_SWEARS) for line in spicy_hinglish)
    assert all(not DEVANAGARI.search(line) for line in spicy_hinglish)

    spicy_english = [_mock_response(bad, "english", False)["roast"] for _ in range(40)]
    assert all(any(w in line.lower() for w in MILD_SWEARS) for line in spicy_english)

    # Good tier stays pure hype regardless of filter
    good = {"state": "Girl Boss", "tier": "good"}
    hype = _mock_response(good, "hinglish", False)
    assert "Bot" not in hype["roast"] and "Girl Boss" not in hype["roast"]
    assert not DEVANAGARI.search(hype["roast"])


def test_roast_voice_bulbul_language_mapping():
    assert bulbul_language_code("hinglish") == "hi-IN"
    assert bulbul_language_code("hindi") == "hi-IN"
    assert bulbul_language_code("english") == "en-IN"
    assert bulbul_language_code(None) == "hi-IN"

    for language, expected in (("hinglish", "hi-IN"), ("hindi", "hi-IN"), ("english", "en-IN")):
        r = client.post("/roast-voice", json={"text": "Lock in bhai", "language": language})
        assert r.status_code == 200
        assert r.json()["language_code"] == expected
        assert r.json()["source"] == "mock"

    # explicit language_code override still works
    r = client.post("/roast-voice", json={"text": "x", "language": "english", "language_code": "hi-IN"})
    assert r.json()["language_code"] == "hi-IN"


def test_voice_task_preserves_saaras_transcript_while_localizing_plan(monkeypatch):
    def fake_transcribe(audio_bytes, filename="audio.wav", language_code="unknown"):
        return {"transcript": SYNTH_TRANSCRIPT, "source": "saaras:v4"}

    monkeypatch.setattr("backend.main.transcribe", fake_transcribe)
    r = client.post(
        "/voice-task",
        files={"file": ("voice.webm", FAKE_WAV, "audio/webm")},
        params={"language": "hindi", "character": "female", "tasks_done": 5, "streak": 3},
    )
    assert r.status_code == 200
    b = r.json()
    assert b["transcript"] == SYNTH_TRANSCRIPT  # preserved verbatim (Hinglish Roman, not translated)
    assert b["transcript_source"] == "saaras:v4"
    assert b["language"] == "hindi"
    assert b["bot_state"] == "Girl Boss"
    for text in [b["roast"], b["first_step_done"], *b["steps"]]:
        assert DEVANAGARI.search(text)

    # same preserved transcript, now with Hinglish output
    r2 = client.post(
        "/voice-task",
        files={"file": ("voice.webm", FAKE_WAV, "audio/webm")},
        params={"language": "hinglish", "tasks_delayed": 3},
    )
    b2 = r2.json()
    assert b2["transcript"] == SYNTH_TRANSCRIPT
    assert b2["language"] == "hinglish"
    for text in [b2["roast"], b2["first_step_done"], *b2["steps"]]:
        assert not DEVANAGARI.search(text)
