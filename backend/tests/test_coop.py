"""Tests for Co-op Lock In Rooms (create, join, sync, nudge, demo buddy)."""

from fastapi.testclient import TestClient

from backend.main import app

client = TestClient(app)


def test_coop_room_full_lifecycle():
    # 1. Host creates room
    created = client.post(
        "/coop/rooms",
        json={
            "host_name": "Zain",
            "character": "male",
            "tier": "mid",
            "score": 60,
            "task": "Study RAG embeddings",
            "steps_done": 1,
            "steps_total": 3,
            "timer_phase": "running",
        },
    )
    assert created.status_code == 200
    room = created.json()
    code = room["code"]
    host_id = room["member_id"]
    assert code.startswith("LOCK-")
    assert room["member_count"] == 1
    assert room["squad_aura"] > 0

    # 2. Second person joins via room code
    joined = client.post(
        f"/coop/rooms/{code}/join",
        json={
            "name": "Aisha",
            "character": "female",
            "tier": "good",
            "score": 82,
            "task": "DBMS unit 3 notes",
            "steps_done": 2,
            "steps_total": 3,
            "timer_phase": "running",
        },
    )
    assert joined.status_code == 200
    j_room = joined.json()
    buddy_id = j_room["member_id"]
    assert j_room["member_count"] == 2
    assert j_room["squad_aura"] > room["squad_aura"]

    # 3. Host syncs live checklist progress
    synced = client.post(
        f"/coop/rooms/{code}/sync",
        json={
            "member_id": host_id,
            "steps_done": 3,
            "tier": "good",
            "score": 78,
            "timer_phase": "completed",
        },
    )
    assert synced.status_code == 200
    s_room = synced.json()
    host_entry = next(m for m in s_room["members"] if m["id"] == host_id)
    assert host_entry["steps_done"] == 3
    assert host_entry["timer_phase"] == "completed"

    # 4. Buddy sends a nudge
    nudged = client.post(
        f"/coop/rooms/{code}/nudge",
        json={"member_id": buddy_id, "message": "No larping, finish step 3!"},
    )
    assert nudged.status_code == 200
    assert nudged.json()["nudges"][-1]["text"] == "No larping, finish step 3!"
    assert nudged.json()["nudges"][-1]["sender"] == "Aisha"

    # 5. GET room returns latest state
    fetched = client.get(f"/coop/rooms/{code}")
    assert fetched.status_code == 200
    assert fetched.json()["member_count"] == 2


def test_coop_demo_buddy_and_missing_room_404():
    missing = client.get("/coop/rooms/LOCK-NOPE")
    assert missing.status_code == 404

    created = client.post("/coop/rooms", json={"host_name": "SoloHost"})
    code = created.json()["code"]

    with_buddy = client.post(f"/coop/rooms/{code}/demo-buddy")
    assert with_buddy.status_code == 200
    body = with_buddy.json()
    assert body["member_count"] == 2
    assert any(m["is_demo"] for m in body["members"])
