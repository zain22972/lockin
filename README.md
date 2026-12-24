# LOCK IN 🔒

**Stop larping. Lock in.**

Gen Z voice task agent for the Sarvam Year-End Hackathon (Track: *Stop Procrastinating*).
You name the task you've been delaying → light Gen Z roast → 3 concrete steps → 25-min lock-in timer → aura + streak.

**Demo:** *"Bro I need study RAG, I keep scrolling"* → *"No larping. Lock in. 25 min. Step 1: embeddings quiz now."*

## Sarvam product map

| Product | Model | Endpoint | Status | Code |
|---------|-------|----------|--------|------|
| **Sarvam 105B** (Token Factory) | `sarvam-105b-conversations` | `/v1/chat/completions` | ✅ **Live (M1)** — roast + task breakdown | `backend/services/sarvam_llm.py` |
| **Saaras STT** | `saaras:v4` | `/speech-to-text` | 🔜 M2 (Dec 26) — voice in, Hinglish/Hindi/English | `backend/services/sarvam_stt.py` (planned, not yet calling) |
| **Bulbul TTS** | `bulbul:v4-flash` | `/text-to-speech` | 🔜 M2 (Dec 28) — coach voice out | `backend/services/sarvam_tts.py` (planned, not yet calling) |

> Honest-by-design: Saaras/Bulbul modules exist as adapters but do **not** call the APIs yet. They will be marked live only when the code actually calls them.

## Setup

```bash
python -m venv .venv
.venv\Scripts\activate        # Windows
pip install -r requirements.txt

copy .env.example .env         # then paste your key from https://indus.sarvam.ai
# SARVAM_API_KEY=your_key_here
```

## Run

```bash
uvicorn backend.main:app --reload
# API docs: http://127.0.0.1:8000/docs
```

### No key / no credits? Mock mode works out of the box:

```bash
set USE_MOCK_SARVAM=true && uvicorn backend.main:app --reload
```

## API

| Method | Path | What |
|--------|------|------|
| GET | `/health` | Liveness check |
| POST | `/task` | `{ "task": "study RAG, I keep scrolling" }` → roast + 3 steps JSON |

## Test

```bash
python -m pytest backend/tests -v
```

## Roadmap

- **M1 (Dec 25)** ✅ FastAPI skeleton, 105B roast/plan endpoint, mock mode, tests
- **M2 (Dec 26–27)** Saaras voice in, 105B agent tools, aura/streak, task DB
- **M3 (Dec 28)** React UI, Bulbul coach voice out, 25-min timer
- **M4 (Dec 29–30)** Bot states (Locked In / Performative / Cooked), cards, mascot, demo video

## Team

Solo — Zain ([@zain22972](https://github.com/zain22972))
