"""M1 tests: health + /task in mock mode (no key, no credits burned)."""

import os

os.environ["USE_MOCK_SARVAM"] = "true"  # force mock before importing app

from fastapi.testclient import TestClient

from backend.main import app

client = TestClient(app)


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_task_mock_returns_roast_and_steps():
    r = client.post("/task", json={"task": "study RAG embeddings, I keep scrolling"})
    assert r.status_code == 200
    body = r.json()
    assert body["source"] == "mock"
    assert isinstance(body["roast"], str) and body["roast"]
    assert isinstance(body["steps"], list) and len(body["steps"]) == 3


def test_task_rejects_empty():
    r = client.post("/task", json={"task": ""})
    assert r.status_code == 422
