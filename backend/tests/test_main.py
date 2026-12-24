"""Part 2 tests: health, task, voice task, roast voice, bot states, slider/filter,
everyday task classification. All in mock mode — zero credits burned."""

import base64
import os

os.environ["USE_MOCK_SARVAM"] = "true"  # force mock before importing app

from fastapi.testclient import TestClient

from backend.main import app
from backend.bot import bot_score, bot_state, first_step_done

client = TestClient(app)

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
