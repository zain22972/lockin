from fastapi.testclient import TestClient


def test_visit_counter_counts_views_and_unique_visitors(tmp_path, monkeypatch):
    monkeypatch.setenv("VISITS_DB", str(tmp_path / "visits.json"))
    from backend import main

    client = TestClient(main.app)
    r1 = client.post("/visits", json={"visitor_id": "browser-a"}).json()
    r2 = client.post("/visits", json={"visitor_id": "browser-a"}).json()
    r3 = client.post("/visits", json={"visitor_id": "browser-b"}).json()
    assert (r1["total_views"], r2["total_views"], r3["total_views"]) == (1, 2, 3)
    assert r3["unique_visitors"] == 2
    assert r3["today_views"] == 3

    stats = client.get("/visits").json()
    assert stats["total_views"] == 3
    assert len(stats["last_7_days"]) == 1
    assert stats["last_7_days"][0]["views"] == 3


def test_visit_ids_are_hashed_not_stored_raw(tmp_path, monkeypatch):
    db = tmp_path / "visits.json"
    monkeypatch.setenv("VISITS_DB", str(db))
    from backend.services.visits import record_visit

    record_visit("secret-browser-id")
    assert "secret-browser-id" not in db.read_text()
