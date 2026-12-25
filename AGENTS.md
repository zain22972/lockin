# AGENTS.md — LOCK IN

Mission: LOCK IN, FastAPI + LangGraph + React + Sarvam, Dec 25–30. Demo ready, working journey first.

## Stack
- Backend: Python, FastAPI, Pydantic, httpx, pytest
- Frontend: React, Vite, TypeScript (M3)
- Sarvam: 105B (live), Saaras STT + Bulbul TTS (M2 planned)

## Sarvam rules
- Official docs only: https://docs.sarvam.ai — do not invent endpoints/models/fields.
- Adapter pattern + mock: `USE_MOCK_SARVAM=true`.
- Secrets in env only. Never hardcode, print, or commit `SARVAM_API_KEY`. `.env.example` holds names only.
- Do not claim Saaras/Bulbul usage until code actually calls them.

## Architecture
- `backend/` and `frontend/`. Typed service adapters, one job each.
- Timeout/error fallback on every Sarvam call. `/health` endpoint. CORS for localhost.
- No DB, auth, or Docker unless approved. Small, boring code.

## Working style
- Plan first for multi-file work. One milestone at a time.
- Run tests/build/browser check; report files, commands, results, issues.
- Ask before: new deps, deletions, architecture changes, commit, push, deploy.
- No destructive actions.

## Quality bar
- pytest passes (health, main flow, mock, error). `npm run build` passes when frontend exists.
- UI states: loading/empty/success/error, mobile-friendly.
- README: setup, env, run, architecture, demo, limits.

## Demo
- One journey, Indic Sarvam value shown in first 30 sec, mock fallback ready.
- Screenshots + script before stretch features.
