"""Tests for Sarvam Document AI and Sarvam Voice Agents (Samvaad) skeleton routes."""

from fastapi.testclient import TestClient

from backend.main import app

client = TestClient(app)


def test_doc_ai_parse_status_results_lifecycle_mock(monkeypatch):
    monkeypatch.setenv("USE_MOCK_SARVAM", "true")

    submit = client.post(
        "/doc-ai/parse",
        data={"sample_name": "DBMS_Normalization_Unit3.pdf", "language": "en-IN", "output_format": "md"},
    )
    assert submit.status_code == 200
    body = submit.json()
    assert body["skeleton"] is True
    assert body["model"] == "sarvam-vision-v1"
    assert body["source"] == "mock"
    assert body["output_format"] == "md"
    assert body["endpoint"] == "https://api.sarvam.ai/doc-ai/v1/job/parse"
    job_id = body["job_id"]
    assert job_id.startswith("docai_mock_")

    status = client.get(f"/doc-ai/jobs/{job_id}/status")
    assert status.status_code == 200
    st = status.json()
    assert st["job_id"] == job_id
    assert st["status"] == "completed"
    assert st["skeleton"] is True

    results = client.get(f"/doc-ai/jobs/{job_id}/results", params={"format": "md"})
    assert results.status_code == 200
    res = results.json()
    assert res["job_id"] == job_id
    assert res["type"] == "digitise"
    assert "DBMS Normalization Unit3" in res["markdown"]
    assert len(res["blocks"]) >= 3
    assert "DBMS Normalization Unit3" in res["suggested_task"]


def test_doc_ai_parse_with_uploaded_file_and_rejects_bad_extension(monkeypatch):
    monkeypatch.setenv("USE_MOCK_SARVAM", "true")

    ok = client.post(
        "/doc-ai/parse",
        files={"file": ("handwritten_notes.png", b"\x89PNG\r\n\x1a\nfake", "image/png")},
        data={"language": "hi-IN", "output_format": "json", "content_type": "handwritten"},
    )
    assert ok.status_code == 200
    assert ok.json()["filename"] == "handwritten_notes.png"
    assert ok.json()["output_format"] == "json"
    assert ok.json()["content_type"] == "handwritten"

    bad = client.post(
        "/doc-ai/parse",
        files={"file": ("malware.exe", b"nope", "application/octet-stream")},
    )
    assert bad.status_code == 422


def test_agent_status_does_not_leak_secrets(monkeypatch):
    secret_val = "sk_super_secret_samvaad_token_12345"
    monkeypatch.setenv("USE_MOCK_SARVAM", "false")
    monkeypatch.setenv("SARVAM_VOICE_AGENT_API_KEY", secret_val)
    monkeypatch.setenv("SARVAM_ORG_ID", "org_test")
    monkeypatch.setenv("SARVAM_WORKSPACE_ID", "ws_test")
    monkeypatch.setenv("SARVAM_AGENT_APP_ID", "app_test")

    resp = client.get("/agent/status")
    assert resp.status_code == 200
    data = resp.json()
    assert data["configured"] is True
    assert data["skeleton"] is True
    assert data["auth_header"] == "X-API-Key"
    assert data["python_sdk"] == "sarvam-conv-ai-sdk"
    assert data["service_urls"]["authoring"] == "https://apps.sarvam.ai/api/app-authoring"
    assert secret_val not in resp.text


def test_agent_blueprint_and_session_skeleton(monkeypatch):
    monkeypatch.setenv("USE_MOCK_SARVAM", "true")

    bp = client.post(
        "/agent/blueprint",
        json={
            "character": "female",
            "language": "hindi",
            "roast_tier": "mild",
            "task": "Finish OS scheduling assignment",
            "bot_state": "Girl Boss",
        },
    )
    assert bp.status_code == 200
    bp_data = bp.json()
    assert bp_data["skeleton"] is True
    assert bp_data["speaker"] == "aparna_hi_customer"
    assert bp_data["language_code"] == "hi-IN"
    assert "AsyncSamvaadAgent" in bp_data["python_sdk_snippet"]
    assert len(bp_data["tools"]) == 4
    assert any(t["name"] == "build_action_plan" for t in bp_data["tools"])

    sess = client.post(
        "/agent/session",
        json={
            "user_id": "zain-42",
            "character": "male",
            "language": "hyderabadi",
            "roast_tier": "clean",
            "task": "Study RAG embeddings",
            "bot_state": "Cooked Bot",
        },
    )
    assert sess.status_code == 200
    s_data = sess.json()
    assert s_data["skeleton"] is True
    assert s_data["session_id"].startswith("samvaad_skel_")
    assert s_data["interaction_config"]["sample_rate"] == 16000
    assert s_data["interaction_config"]["interaction_type"] == "CALL"
    assert len(s_data["preview_transcript"]) == 3


def test_agent_plan_builds_cooking_plan_and_respects_duration(monkeypatch):
    monkeypatch.setenv("USE_MOCK_SARVAM", "true")

    resp = client.post(
        "/agent/plan",
        json={
            "utterance": "Help me make a 35 min Hyderabadi chicken biryani cooking plan",
            "character": "male",
            "language": "english",
            "roast_tier": "clean",
            "bot_state": "Locked In Bot",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["category"] == "cooking"
    assert data["recommended_timer_minutes"] == 35
    assert "Biryani" in data["title"]
    assert len(data["prep_items"]) >= 3
    assert len(data["steps"]) == 3
    assert any(a["tool"] == "start_session" for a in data["agent_actions"])

    # Also verify /task classifies cooking utterances properly
    task_resp = client.post(
        "/task",
        json={"task": "Cook paneer butter masala for dinner", "language": "english"},
    )
    assert task_resp.status_code == 200
    assert task_resp.json()["task_type"] == "cooking"


def test_agent_plan_study_and_validation(monkeypatch):
    monkeypatch.setenv("USE_MOCK_SARVAM", "true")

    study = client.post(
        "/agent/plan",
        json={"utterance": "Study OS deadlocks for 45 mins", "language": "hyderabadi"},
    )
    assert study.status_code == 200
    s_data = study.json()
    assert s_data["category"] == "study"
    assert s_data["recommended_timer_minutes"] == 45
    assert len(s_data["steps"]) == 3

    bad = client.post("/agent/plan", json={"utterance": " "})
    assert bad.status_code == 422


def test_agent_plan_stream_sse_and_custom_user_input(monkeypatch):
    monkeypatch.setenv("USE_MOCK_SARVAM", "true")

    resp = client.post(
        "/agent/plan/stream",
        json={
            "utterance": "Make masala maggi with cheese and egg in 12 min",
            "character": "male",
            "language": "english",
        },
    )
    assert resp.status_code == 200
    assert "text/event-stream" in resp.headers.get("content-type", "")
    body = resp.text
    assert "event: status" in body
    assert "event: prep" in body
    assert "event: step" in body
    assert "event: plan" in body
    assert "event: done" in body
    assert "cheese" in body.lower() and "egg" in body.lower()
    assert "maggi" in body.lower()


def test_doc_ai_extracts_real_text_from_uploaded_markdown(monkeypatch):
    monkeypatch.setenv("USE_MOCK_SARVAM", "true")
    content = b"# Organic Chemistry Chapter 4\nAlkanes and Cycloalkanes\nPractice IUPAC naming for 5 molecules\n"
    submit = client.post(
        "/doc-ai/parse",
        files={"file": ("chem_ch4.md", content, "text/markdown")},
        data={"language": "en-IN", "output_format": "md"},
    )
    assert submit.status_code == 200
    job_id = submit.json()["job_id"]
    assert submit.json()["source"] == "local-extract"

    res = client.get(f"/doc-ai/jobs/{job_id}/results")
    assert res.status_code == 200
    data = res.json()
    assert data["source"] == "local-extract"
    assert "Organic Chemistry Chapter 4" in data["markdown"]
    assert "Alkanes and Cycloalkanes" in data["markdown"]


def test_byok_header_switches_health_mode_without_leaking(monkeypatch):
    monkeypatch.setenv("USE_MOCK_SARVAM", "true")
    assert client.get("/health").json()["sarvam_mode"] == "mock"
    assert client.get("/health", headers={"X-Sarvam-Api-Key": "sk_demo_live_key"}).json()["sarvam_mode"] == "live"
    # Subsequent request without header stays cleanly in mock mode
    assert client.get("/health").json()["sarvam_mode"] == "mock"


def test_south_indian_languages_agent_plan_and_blueprint(monkeypatch):
    monkeypatch.setenv("USE_MOCK_SARVAM", "true")
    for lang, expected_code in (("kannada", "kn-IN"), ("malayalam", "ml-IN"), ("telugu", "te-IN")):
        bp = client.post(
            "/agent/blueprint",
            json={"character": "male", "language": lang, "task": "Study DBMS unit 2"},
        )
        assert bp.status_code == 200
        assert bp.json()["language_code"] == expected_code

        plan = client.post(
            "/agent/plan",
            json={"utterance": "Make masala dosa in 25 min", "language": lang},
        )
        assert plan.status_code == 200
        data = plan.json()
        assert data["category"] == "cooking"
        assert data["recommended_timer_minutes"] == 25
        assert len(data["steps"]) == 3
        assert len(data["agent_reply"]) > 10


def test_prism_judge_teach_back_and_excuse_detection(monkeypatch):
    monkeypatch.setenv("USE_MOCK_SARVAM", "true")

    strong = client.post(
        "/prism/judge",
        json={
            "task": "Study RAG embeddings",
            "steps": ["Read embedding docs", "Write vector similarity notes"],
            "user_text": "RAG embeddings convert text chunks into dense vectors so cosine similarity retrieves relevant context before the LLM generates an answer.",
            "language": "english",
            "mode": "teach_back",
        },
    )
    assert strong.status_code == 200
    s_data = strong.json()
    assert s_data["model"] == "sarvam-prism"
    assert s_data["pass_teach_back"] is True
    assert s_data["mastery_pct"] >= 62
    assert s_data["card_boost"] in ("rare_boost", "epic_boost")

    excuse = client.post(
        "/prism/judge",
        json={
            "task": "Study RAG embeddings",
            "steps": [],
            "user_text": "I am tired, maybe tomorrow after scrolling reels",
            "language": "english",
            "mode": "teach_back",
        },
    )
    assert excuse.status_code == 200
    e_data = excuse.json()
    assert e_data["excuse_detected"] is True
    assert e_data["pass_teach_back"] is False


def test_mayura_translate_single_and_batch(monkeypatch):
    monkeypatch.setenv("USE_MOCK_SARVAM", "true")

    single = client.post(
        "/translate",
        json={"text": "Lock in! 🔒", "target_language": "kannada"},
    )
    assert single.status_code == 200
    s = single.json()
    assert s["model"] == "mayura:v1"
    assert s["target_language_code"] == "kn-IN"
    assert "ಲಾಕ್ ಇನ್" in s["translated_text"]

    batch = client.post(
        "/translate/batch",
        json={"texts": ["Lock in! 🔒", "We're actually cooking 🔥"], "target_language": "telugu"},
    )
    assert batch.status_code == 200
    b = batch.json()
    assert b["target_language_code"] == "te-IN"
    assert len(b["translations"]) == 2
    assert "లాక్ ఇన్" in b["translations"][0]


def test_sarvam_dictate_cleans_brain_dump_to_markdown_and_checklist(monkeypatch):
    monkeypatch.setenv("USE_MOCK_SARVAM", "true")

    resp = client.post(
        "/dictate/clean",
        data={
            "raw_text": "Um okay so basically revise BCNF normalization and uh practice 5 SQL join queries and also finish project README",
            "language": "english",
        },
    )
    assert resp.status_code == 200
    d = resp.json()
    assert d["endpoint"] == "https://api.sarvam.ai/v2/dictate"
    assert "## Cleaned Brain-Dump Notes" in d["clean_markdown"]
    assert "basically" not in d["clean_markdown"].lower()
    assert len(d["checklist_steps"]) >= 2
    assert len(d["corrections"]) >= 1


def test_doc_ai_real_file_upload_and_pasted_text_return_inline_content(monkeypatch):
    monkeypatch.setenv("USE_MOCK_SARVAM", "true")

    content = (
        "Operating Systems Deadlocks\n"
        "1. Mutual Exclusion requires at least one non-shareable resource.\n"
        "2. Hold and Wait occurs when a process holds one resource while waiting for another.\n"
        "3. Circular Wait forms a closed chain of waiting processes.\n"
    ).encode("utf-8")

    resp = client.post(
        "/doc-ai/parse",
        files={"file": ("OS_Deadlocks.txt", content, "text/plain")},
        data={"language": "en-IN", "output_format": "md", "content_type": "printed"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["source"] == "local-extract"
    assert data["skeleton"] is False
    assert "Operating Systems Deadlocks" in data["markdown"]
    assert "Circular Wait" in data["markdown"]
    assert len(data["blocks"]) >= 4
    assert len(data["checklist_steps"]) >= 3
    assert data["word_count"] > 15
