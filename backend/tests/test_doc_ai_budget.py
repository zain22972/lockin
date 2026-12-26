"""Token-budget tests for Sarvam Document AI: page caps, text caps, dedupe, cache, and
'only send formats Sarvam accepts' so a single upload can never burn unbounded credits."""

import io

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.services import sarvam_doc_ai as docai
from backend.services.sarvam_doc_ai import (
    DOC_AI_MAX_CHARS,
    HARD_PAGE_CAP,
    clamp_pages,
    estimate_tokens,
    normalize_text,
    reset_parse_cache_for_tests,
    submit_parse_job,
)

client = TestClient(app)


def make_pdf(pages: int) -> bytes:
    from pypdf import PdfWriter

    writer = PdfWriter()
    for _ in range(pages):
        writer.add_blank_page(width=200, height=200)
    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()


@pytest.fixture(autouse=True)
def _reset():
    reset_parse_cache_for_tests()
    yield
    reset_parse_cache_for_tests()


def test_clamp_pages_defaults_and_hard_cap():
    assert clamp_pages(None) == docai.DEFAULT_MAX_PAGES == 10
    assert clamp_pages(0) == 1
    assert clamp_pages(-5) == 1
    assert clamp_pages(9999) == HARD_PAGE_CAP
    assert clamp_pages("25") == 25  # type: ignore[arg-type]
    assert clamp_pages("abc") == 10  # type: ignore[arg-type]


def test_normalize_text_dedupes_and_caps_on_line_boundary():
    repeated = ["Page header of doom"] * 50
    body = [f"Line {i} about DBMS normalization and BCNF." for i in range(500)]
    out = normalize_text("\n".join(repeated + body))
    assert out.count("Page header of doom") == 1
    assert len(out) <= DOC_AI_MAX_CHARS + 2
    assert out.splitlines()[-1].endswith(("…", "BCNF."))
    assert estimate_tokens(4000) == 1001


def test_large_pdf_is_limited_to_max_pages_before_sarvam(monkeypatch):
    monkeypatch.setenv("USE_MOCK_SARVAM", "true")
    pdf = make_pdf(40)
    res = submit_parse_job(pdf, "big.pdf", max_pages=5)
    assert res["pages_total"] == 40
    assert res["pages_sent"] == 5
    assert res["truncated"] is True
    assert res["usage"]["pages_sent"] == 5
    assert res["usage"]["credits_spent"] == 0  # mock mode: no Sarvam credits


def test_live_pdf_is_truncated_and_only_capped_bytes_sent(monkeypatch):
    monkeypatch.setenv("USE_MOCK_SARVAM", "false")
    monkeypatch.setenv("SARVAM_API_KEY", "test_key")
    sent = {}

    class FakeResp:
        status_code = 200
        headers = {"content-type": "application/json"}

        def json(self):
            return {"job_id": "job_live_1", "run_id": "run_1", "status": "pending"}

    def fake_post(self, url, headers=None, data=None, files=None, **kw):
        sent["bytes"] = files[0][1][1]
        return FakeResp()

    monkeypatch.setattr("httpx.Client.post", fake_post)
    pdf = make_pdf(30)
    res = submit_parse_job(pdf, "thesis.pdf", max_pages=3)
    assert res["source"] == docai.DOC_AI_MODEL
    assert res["pages_total"] == 30 and res["pages_sent"] == 3
    assert res["usage"]["credits_spent"] == 3  # billed pages, not 30
    from pypdf import PdfReader

    assert len(PdfReader(io.BytesIO(sent["bytes"])).pages) == 3


def test_docx_never_hits_sarvam_vision(monkeypatch):
    monkeypatch.setenv("USE_MOCK_SARVAM", "false")
    monkeypatch.setenv("SARVAM_API_KEY", "test_key")

    def boom(*a, **k):
        raise AssertionError("Sarvam Vision must not be called for DOCX (local extract only)")

    monkeypatch.setattr("httpx.Client.post", boom)
    res = submit_parse_job(b"irrelevant", "notes.docx", pasted_text="Normalization rules:\n1. 1NF")
    assert res["source"] == "local-extract"
    assert res["usage"]["credits_spent"] == 0


def test_oversized_file_stays_local(monkeypatch):
    monkeypatch.setenv("USE_MOCK_SARVAM", "false")
    monkeypatch.setenv("SARVAM_API_KEY", "test_key")

    def boom(*a, **k):
        raise AssertionError("oversized uploads must not be sent")

    monkeypatch.setattr("httpx.Client.post", boom)
    big = b"%PDF-1.4" + b"0" * (docai.SARVAM_MAX_BYTES + 10)
    res = submit_parse_job(big, "huge.pdf")
    assert res["usage"]["credits_spent"] == 0


def test_reparsing_same_document_is_free(monkeypatch):
    monkeypatch.setenv("USE_MOCK_SARVAM", "true")
    first = submit_parse_job(b"", "rag.md", pasted_text="# RAG\n\nEmbeddings map text to vectors.")
    second = submit_parse_job(b"", "rag.md", pasted_text="# RAG\n\nEmbeddings map text to vectors.")
    assert first["cached"] is False and second["cached"] is True
    assert first["job_id"] == second["job_id"]
    assert second["usage"]["credits_spent"] == 0


def test_parse_endpoint_accepts_max_pages_and_returns_budget(monkeypatch):
    monkeypatch.setenv("USE_MOCK_SARVAM", "true")
    res = client.post(
        "/doc-ai/parse",
        data={"sample_name": "budget.pdf", "max_pages": "5", "pasted_text": "A\nB\nC"},
    )
    assert res.status_code == 200
    body = res.json()
    for key in ("pages_total", "pages_sent", "truncated", "est_tokens", "usage", "cached"):
        assert key in body
    assert body["usage"]["pages_sent"] == 0  # pasted text only → nothing sent to Sarvam
