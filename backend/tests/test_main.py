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
KANNADA = re.compile(r"[\u0C80-\u0CFF]")
MALAYALAM = re.compile(r"[\u0D00-\u0D7F]")
TELUGU = re.compile(r"[\u0C00-\u0C7F]")
MILD_SWEARS = ("damn", "hell", "crap")
HYDERABADI_MILD = ("baigan", "lanja", "dhed")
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
    assert b["language"] == "hyderabadi"  # default
    assert "bas itna hi" in b["first_step_done"]  # Hyderabadi first action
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
    # mock hype line — proves no-roast path for good tier (default Hyderabadi here)
    assert any(w in b["roast"].lower() for w in ("let's go", "aura", "certified", "hau", "jamke"))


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


def test_language_defaults_to_hyderabadi_roman_slang():
    r = client.post("/task", json={"task": "write my essay", "tasks_delayed": 3})
    assert r.status_code == 200
    b = r.json()
    assert b["language"] == "hyderabadi"
    assert b["bot_tier"] == "bad"
    assert b["task_type"] == "draft"
    for text in [b["roast"], b["first_step_done"], *b["steps"]]:
        assert text and not DEVANAGARI.search(text)
    assert "Isko abhi 5 line" in b["first_step_done"]  # Hyderabadi first action
    assert "baigan" in b["first_step_done"]
    roast = b["roast"].lower()
    assert any(w in roast for w in ("bhai", "kaiku", "hau", "dost", "larping", "teen"))


def test_language_hinglish_roman_mix():
    r = client.post(
        "/task",
        json={"task": "write my essay", "tasks_delayed": 3, "language": "hinglish"},
    )
    assert r.status_code == 200
    b = r.json()
    assert b["language"] == "hinglish"
    assert "Abhi iska" in b["first_step_done"]
    for text in [b["roast"], b["first_step_done"], *b["steps"]]:
        assert text and not DEVANAGARI.search(text)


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
    assert normalize_language(None) == "hyderabadi"
    assert normalize_language("klingon") == "hyderabadi"
    assert tuple(normalize_language(lang) for lang in LANGUAGES) == LANGUAGES
    expected_type = "draft"
    for lang in LANGUAGES:
        step = first_step_done("write my history essay tonight", lang)
        assert step["type"] == expected_type
        assert step["action"]
        if lang == "hindi":
            assert DEVANAGARI.search(step["action"])
        elif lang == "kannada":
            assert KANNADA.search(step["action"])
        elif lang == "malayalam":
            assert MALAYALAM.search(step["action"])
        elif lang == "telugu":
            assert TELUGU.search(step["action"])
        elif lang == "hyderabadi":
            assert not DEVANAGARI.search(step["action"])
            assert "draft" in step["action"] and "baigan" in step["action"]
        elif lang == "hinglish":
            assert not DEVANAGARI.search(step["action"])
            assert "draft" in step["action"]
        else:
            assert step["action"].startswith("Write a 5-sentence")
    # deterministic fallback category is localized too
    assert DEVANAGARI.search(first_step_done("do the thing", "hindi")["action"])
    assert not DEVANAGARI.search(first_step_done("do the thing", "hyderabadi")["action"])
    assert not DEVANAGARI.search(first_step_done("do the thing", "hinglish")["action"])
    assert "nakko" in first_step_done("do the thing", "hyderabadi")["action"]


def test_system_prompt_language_script_intensity_and_filter():
    bad = {"state": "Cooked Bot", "tier": "bad"}
    hyderabadi_clean = _build_system_prompt(80, True, bad, "hyderabadi")
    assert "OUTPUT LANGUAGE = HYDERABADI" in hyderabadi_clean
    assert "ROMAN script" in hyderabadi_clean and "NEVER use Devanagari" in hyderabadi_clean
    assert "kaiku" in hyderabadi_clean and "nakko" in hyderabadi_clean
    assert "SWEAR FILTER ON — ZERO PROFANITY" in hyderabadi_clean
    assert "baigan" in hyderabadi_clean and "not even mild ones" in hyderabadi_clean
    assert "savage roast" in hyderabadi_clean  # slider controls intensity

    hyderabadi_off = _build_system_prompt(50, False, bad, "hyderabadi")
    assert "SWEAR FILTER OFF — MILD GEN Z / HYDERABADI GAALI ALLOWED" in hyderabadi_off
    assert "baigan" in hyderabadi_off and "lanja" in hyderabadi_off
    assert "strictly forbidden" in hyderabadi_off.lower()
    assert "slurs" in hyderabadi_off.lower()
    assert "standard Gen Z banter" in hyderabadi_off

    hinglish_clean = _build_system_prompt(80, True, bad, "hinglish")
    assert "OUTPUT LANGUAGE = HINGLISH" in hinglish_clean
    assert "ROMAN script" in hinglish_clean and "NEVER use Devanagari" in hinglish_clean
    assert "SWEAR FILTER ON — ZERO PROFANITY" in hinglish_clean
    assert "not even mild ones" in hinglish_clean
    assert "savage roast" in hinglish_clean  # slider controls intensity

    hinglish_off = _build_system_prompt(80, False, bad, "hinglish")
    assert "SWEAR FILTER OFF — MILD GEN Z / HYDERABADI GAALI ALLOWED" in hinglish_off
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
    assert "MILD GEN Z / HYDERABADI GAALI ALLOWED" in good_prompt
    assert "always wins over the roast intensity slider" in good_prompt


def test_script_guard_matches_language():
    assert _matches_language(["Bro lock in kar"], "hinglish")
    assert _matches_language(["Bhai kaiku time waste kar raha hai, hau lock in kar"], "hyderabadi")
    assert not _matches_language(["भई लॉक इन कर"], "hyderabadi")
    assert not _matches_language(["भई लॉक इन कर"], "hinglish")
    assert not _matches_language(["Bro lock in kar"], "hindi")
    assert _matches_language(["भई लॉक इन कर"], "hindi")
    assert _matches_language(["Bro lock in"], "english")
    assert not _matches_language(["भई लॉक इन"], "english")
    # mixed-script token like "बhai" is rejected for every language
    assert not _matches_language(["बhai, तू लॉक इन कर"], "hindi")
    assert not _matches_language(["बhai, lock in kar"], "hinglish")
    assert not _matches_language(["बhai, kaiku time waste"], "hyderabadi")
    # Hindi may keep technical acronyms in Latin as whole tokens
    assert _matches_language(["भई DBMS और SQL का रिवीजन कर"], "hindi")
    assert not re.search(r"(?:[\u0900-\u097F][A-Za-z]|[A-Za-z][\u0900-\u097F])", "भई DBMS और SQL का रिवीजन कर")


def test_mock_swear_filter_on_zero_vs_off_mild():
    bad = {"state": "Cooked Bot", "tier": "bad"}
    clean_hinglish = [_mock_response(bad, "hinglish", True)["roast"] for _ in range(40)]
    assert all(not any(w in line.lower() for w in MILD_SWEARS) for line in clean_hinglish)
    assert all(not DEVANAGARI.search(line) for line in clean_hinglish)
    assert all("bakwaas" not in line.lower() for line in clean_hinglish)

    spicy_hinglish = [_mock_response(bad, "hinglish", False)["roast"] for _ in range(40)]
    assert all(any(w in line.lower() for w in MILD_SWEARS) for line in spicy_hinglish)
    assert all(not DEVANAGARI.search(line) for line in spicy_hinglish)

    clean_hyderabadi = [_mock_response(bad, "hyderabadi", True)["roast"] for _ in range(40)]
    assert all(not any(w in line.lower() for w in HYDERABADI_MILD) for line in clean_hyderabadi)
    assert all(not DEVANAGARI.search(line) for line in clean_hyderabadi)
    assert all(any(w in line.lower() for w in ("bhai", "kaiku", "hau", "dost")) for line in clean_hyderabadi)

    spicy_hyderabadi = [_mock_response(bad, "hyderabadi", False)["roast"] for _ in range(40)]
    assert all(any(w in line.lower() for w in HYDERABADI_MILD) for line in spicy_hyderabadi)
    assert all(not DEVANAGARI.search(line) for line in spicy_hyderabadi)

    spicy_english = [_mock_response(bad, "english", False)["roast"] for _ in range(40)]
    assert all(any(w in line.lower() for w in MILD_SWEARS) for line in spicy_english)

    clean_english = [_mock_response(bad, "english", True)["roast"] for _ in range(40)]
    assert all(not any(w in line.lower() for w in MILD_SWEARS) for line in clean_english)

    clean_hindi = [_mock_response(bad, "hindi", True)["roast"] for _ in range(40)]
    assert all(DEVANAGARI.search(line) and "बकवास" not in line for line in clean_hindi)

    # Good tier stays pure hype regardless of filter or language
    good = {"state": "Girl Boss", "tier": "good"}
    for lang in LANGUAGES:
        hype = _mock_response(good, lang, False)
        assert hype["roast"]
        assert "Cooked" not in hype["roast"]
        if lang == "hindi":
            assert DEVANAGARI.search(hype["roast"])
        else:
            assert not DEVANAGARI.search(hype["roast"])


def test_mock_all_languages_all_tiers_and_slider_states():
    for lang in LANGUAGES:
        for tier, state in (
            ("bad", "Cooked Bot"),
            ("mid", "Performative Bot"),
            ("good", "Locked In Bot"),
        ):
            res = _mock_response({"state": state, "tier": tier}, lang, False)
            assert res["roast"] and len(res["steps"]) == 3
            for text in [res["roast"], *res["steps"]]:
                if lang == "hindi":
                    assert DEVANAGARI.search(text), (lang, tier, text)
                elif lang == "kannada":
                    assert KANNADA.search(text), (lang, tier, text)
                elif lang == "malayalam":
                    assert MALAYALAM.search(text), (lang, tier, text)
                elif lang == "telugu":
                    assert TELUGU.search(text), (lang, tier, text)
                else:
                    assert not DEVANAGARI.search(text), (lang, tier, text)
                    assert re.search(r"[A-Za-z]", text), (lang, tier, text)
    # Slider still maps to explicit intensity guidance in every language.
    bad = {"state": "Cooked Bot", "tier": "bad"}
    for lang in LANGUAGES:
        assert "gentle teasing" in _build_system_prompt(10, True, bad, lang)
        assert "standard Gen Z banter" in _build_system_prompt(50, True, bad, lang)
        assert "savage roast" in _build_system_prompt(90, True, bad, lang)
        # Filter rule always wins over slider heat.
        assert "filter rule always wins" in _build_system_prompt(90, True, bad, lang)


def test_roast_voice_bulbul_language_mapping():
    assert bulbul_language_code("hyderabadi") == "hi-IN"
    assert bulbul_language_code("hinglish") == "hi-IN"
    assert bulbul_language_code("hindi") == "hi-IN"
    assert bulbul_language_code("english") == "en-IN"
    assert bulbul_language_code("kannada") == "kn-IN"
    assert bulbul_language_code("malayalam") == "ml-IN"
    assert bulbul_language_code("telugu") == "te-IN"
    assert bulbul_language_code(None) == "hi-IN"

    for language, expected in (
        ("hyderabadi", "hi-IN"),
        ("hinglish", "hi-IN"),
        ("hindi", "hi-IN"),
        ("english", "en-IN"),
        ("kannada", "kn-IN"),
        ("malayalam", "ml-IN"),
        ("telugu", "te-IN"),
    ):
        r = client.post("/roast-voice", json={"text": "Lock in bhai", "language": language})
        assert r.status_code == 200
        assert r.json()["language_code"] == expected
        assert r.json()["source"] == "mock"

    # default request language is Hyderabadi -> hi-IN
    r = client.post("/roast-voice", json={"text": "Lock in bhai"})
    assert r.json()["language_code"] == "hi-IN"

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

    # same preserved transcript, now with Hyderabadi output (default)
    r2 = client.post(
        "/voice-task",
        files={"file": ("voice.webm", FAKE_WAV, "audio/webm")},
        params={"language": "hyderabadi", "tasks_delayed": 3},
    )
    b2 = r2.json()
    assert b2["transcript"] == SYNTH_TRANSCRIPT
    assert b2["language"] == "hyderabadi"
    for text in [b2["roast"], b2["first_step_done"], *b2["steps"]]:
        assert not DEVANAGARI.search(text)
    assert "bas itna hi" in b2["first_step_done"]
    assert any(w in b2["roast"].lower() for w in ("bhai", "kaiku", "hau", "dost", "larping"))

    # Hinglish output still preserves the same transcript
    r3 = client.post(
        "/voice-task",
        files={"file": ("voice.webm", FAKE_WAV, "audio/webm")},
        params={"language": "hinglish", "tasks_delayed": 3},
    )
    b3 = r3.json()
    assert b3["transcript"] == SYNTH_TRANSCRIPT
    assert b3["language"] == "hinglish"
    for text in [b3["roast"], b3["first_step_done"], *b3["steps"]]:
        assert not DEVANAGARI.search(text)


def test_voice_task_defaults_to_hyderabadi_and_preserves_transcript(monkeypatch):
    captured = {}

    def fake_transcribe(audio_bytes, filename="audio.wav", language_code="unknown"):
        captured["audio"] = audio_bytes
        return {"transcript": SYNTH_TRANSCRIPT, "source": "saaras:v4"}

    monkeypatch.setattr("backend.main.transcribe", fake_transcribe)
    r = client.post("/voice-task", files={"file": ("voice.webm", FAKE_WAV, "audio/webm")})
    assert r.status_code == 200
    b = r.json()
    assert captured["audio"] == FAKE_WAV
    assert b["transcript"] == SYNTH_TRANSCRIPT
    assert b["transcript_source"] == "saaras:v4"
    assert b["language"] == "hyderabadi"
    assert not DEVANAGARI.search(b["roast"])


# ---------- Part 5: roast tiers, persona, speakers ----------

from backend.bot import normalize_roast_tier, persona_for  # noqa: E402
from backend.services.sarvam_tts import (  # noqa: E402
    SPEAKERS,
    VALID_SPEAKERS,
    resolve_speaker,
    speaker_for,
)


def test_roast_tier_mapping_and_legacy_swear_filter():
    assert normalize_roast_tier("clean") == "clean"
    assert normalize_roast_tier("mild") == "mild"
    assert normalize_roast_tier("unfiltered") == "unfiltered"
    assert normalize_roast_tier("nonsense") is None
    assert normalize_roast_tier(None) is None
    assert persona_for("male") == "sharp_funny"
    assert persona_for("female") == "supportive_tough_love"
    assert persona_for(None) == "sharp_funny"

    bad = {"state": "Cooked Bot", "tier": "bad"}
    clean = _build_system_prompt(80, False, bad, "hyderabadi", roast_tier="clean")
    assert "SWEAR FILTER ON — ZERO PROFANITY" in clean  # tier beats legacy swear_filter=False
    assert "HARD BAN" in clean and "mental health" in clean

    mild = _build_system_prompt(80, True, bad, "hyderabadi", roast_tier="mild")
    assert "SWEAR FILTER OFF — MILD GEN Z / HYDERABADI GAALI ALLOWED" in mild
    assert "mentally" not in mild and "HARD BAN" in mild

    unfiltered = _build_system_prompt(90, True, bad, "english", roast_tier="unfiltered")
    assert "ROAST TIER = UNFILTERED" in unfiltered
    assert "mild profanity is allowed" in unfiltered
    assert "HARD BAN" in unfiltered
    assert "identity" in unfiltered and "mental health" in unfiltered


def test_persona_rules_male_sharp_female_supportive_and_good_tier():
    bad = {"state": "Cooked Bot", "tier": "bad"}
    male = _build_system_prompt(60, True, bad, "hyderabadi", persona="sharp_funny")
    female = _build_system_prompt(60, True, bad, "hyderabadi", persona="supportive_tough_love")
    assert "sharper and funnier" in male
    assert "supportive tough-love hype" in female
    assert "NEVER roast" not in male  # bad tier roasts
    good = {"state": "Girl Boss", "tier": "good"}
    hype = _build_system_prompt(60, True, good, "hyderabadi", persona="supportive_tough_love")
    assert "NEVER roast" in hype and "supportive tough-love hype" in hype


def test_task_accepts_roast_tier_persona_and_stays_backward_compatible():
    r = client.post(
        "/task",
        json={
            "task": "write my essay",
            "tasks_delayed": 3,
            "character": "male",
            "language": "hyderabadi",
            "roast_tier": "unfiltered",
            "persona": "sharp_funny",
        },
    )
    assert r.status_code == 200
    b = r.json()
    assert b["language"] == "hyderabadi"
    assert b["roast"] and len(b["steps"]) == 3
    # unfiltered uses the mild-spice mock pool (contains a mild word)
    assert any(w in b["roast"].lower() for w in ("baigan", "lanja", "dhed"))
    # legacy payload without new fields still validates
    legacy = client.post("/task", json={"task": "write my essay", "tasks_delayed": 3})
    assert legacy.status_code == 200
    assert legacy.json()["bot_tier"] == "bad"
    # unknown tier is rejected by the schema
    bad = client.post("/task", json={"task": "x", "roast_tier": "nuclear"})
    assert bad.status_code == 422


def test_voice_task_accepts_roast_tier_and_persona_query_params(monkeypatch):
    monkeypatch.setattr(
        "backend.main.transcribe",
        lambda *a, **k: {"transcript": SYNTH_TRANSCRIPT, "source": "saaras:v4"},
    )
    r = client.post(
        "/voice-task",
        files={"file": ("voice.webm", FAKE_WAV, "audio/webm")},
        params={"roast_tier": "clean", "persona": "supportive_tough_love", "character": "female"},
    )
    assert r.status_code == 200
    b = r.json()
    assert b["bot_state"] == "Performative Girlie"  # neutral score 50 -> mid
    assert b["transcript"] == SYNTH_TRANSCRIPT  # preserved
    assert not any(w in b["roast"].lower() for w in MILD_SWEARS)


def test_speaker_mapping_matches_documented_bulbul_ids():
    assert speaker_for("male", "hyderabadi") == "sunny_enhi_customer"
    assert speaker_for("male", "hinglish") == "sunny_enhi_customer"
    assert speaker_for("female", "hyderabadi") == "simran_enhi_customer"
    assert speaker_for("female", "hinglish") == "simran_enhi_customer"
    assert speaker_for("male", "hindi") == "shubh_hi_customer"
    assert speaker_for("female", "hindi") == "aparna_hi_customer"
    assert speaker_for("male", "english") == "shubh_en_recovery"
    assert speaker_for("female", "english") == "aparna_en_companion"
    assert speaker_for("male", "kannada") == "shubh_enhi_companion"
    assert speaker_for("female", "malayalam") == "sanchita_en_companion"
    assert speaker_for("male", "telugu") == "shubh_enhi_companion"
    for who in ("male", "female"):
        for code in SPEAKERS[who].values():
            assert code in VALID_SPEAKERS
            assert code == code.lower()
    assert resolve_speaker(None, None, None) == "shubh_enhi_ads"
    assert resolve_speaker("simran_enhi_customer", "male", "english") == "simran_enhi_customer"
    try:
        resolve_speaker("not_a_real_speaker", "male", "hyderabadi")
        assert False, "unknown speaker must raise"
    except ValueError:
        pass


def test_roast_voice_derives_speaker_from_character_language_and_rejects_unknown():
    r = client.post(
        "/roast-voice",
        json={"text": "Lock in bhai", "language": "hyderabadi", "character": "female", "persona": "supportive_tough_love", "roast_tier": "clean"},
    )
    assert r.status_code == 200
    b = r.json()
    assert b["language_code"] == "hi-IN"
    assert b["speaker"] == "simran_enhi_customer"
    assert b["source"] == "mock"

    r2 = client.post(
        "/roast-voice",
        json={"text": "Lock in", "language": "english", "character": "male"},
    )
    assert r2.json()["language_code"] == "en-IN"
    assert r2.json()["speaker"] == "shubh_en_recovery"

    explicit = client.post(
        "/roast-voice",
        json={"text": "x", "speaker": "sunny_enhi_customer", "character": "female", "language": "hyderabadi"},
    )
    assert explicit.json()["speaker"] == "sunny_enhi_customer"

    bad = client.post("/roast-voice", json={"text": "x", "speaker": "ghost_voice"})
    assert bad.status_code == 422
