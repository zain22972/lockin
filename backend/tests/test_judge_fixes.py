"""Judge-risk fixes: squad room persistence across serverless cold starts, /status honesty, gendered roasts."""

from fastapi.testclient import TestClient

from backend.main import app
from backend.services import coop_rooms, coop_store
from backend.services.sarvam_llm import gendered_roast, roast_and_plan

client = TestClient(app)


def _create_room() -> dict:
    res = client.post(
        "/coop/rooms",
        json={"host_name": "Zain", "character": "male", "tier": "mid", "score": 60, "task": "RAG notes"},
    )
    assert res.status_code == 200
    return res.json()


def test_coop_room_survives_cold_start_via_sqlite(tmp_path, monkeypatch):
    coop_store.reset_for_tests(str(tmp_path / "coop.sqlite3"))
    monkeypatch.setattr(coop_rooms, "_ROOMS", {})  # drop any hot cache

    room = _create_room()
    code = room["code"]

    # Simulate a serverless cold start: the in-memory dict is empty.
    coop_rooms._ROOMS.clear()

    again = client.get(f"/coop/rooms/{code}")
    assert again.status_code == 200
    assert again.json()["code"] == code
    assert again.json()["member_count"] == 1

    # Joining + nudging after the "restart" still works and persists.
    joined = client.post(f"/coop/rooms/{code}/join", json={"name": "Zubeen"})
    assert joined.status_code == 200
    assert joined.json()["member_count"] == 2

    coop_rooms._ROOMS.clear()
    third = client.get(f"/coop/rooms/{code}")
    assert third.status_code == 200
    assert third.json()["member_count"] == 2


def test_unknown_coop_room_returns_friendly_404():
    coop_store.reset_for_tests()
    res = client.get("/coop/rooms/LOCK-ZZZZ")
    assert res.status_code == 404
    assert "not found" in res.json()["detail"]


def test_status_endpoint_reports_mock_mode(monkeypatch):
    monkeypatch.setenv("USE_MOCK_SARVAM", "true")
    res = client.get("/status")
    assert res.status_code == 200
    body = res.json()
    assert body["mode"] == "mock"
    assert body["server_live"] is False
    assert "mock" in body["label"].lower()

    byok = client.get("/status", headers={"X-Sarvam-Api-Key": "sk_test_123"})
    assert byok.json()["mode"] == "byok"


def test_female_coach_roast_has_no_male_salutation(monkeypatch):
    monkeypatch.setenv("USE_MOCK_SARVAM", "true")
    assert "Bro" not in gendered_roast("Bro you've been larping.", "female")
    assert gendered_roast("Bro you've been larping.", "male") == "Bro you've been larping."

    female = roast_and_plan("study RAG embeddings", character="female", language="english")
    assert "Bro" not in female["roast"]
    female_h = roast_and_plan("RAG padhna hai", character="female", language="hyderabadi")
    assert "Bhai" not in female_h["roast"]
