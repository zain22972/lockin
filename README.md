# LOCK IN 🔒

**Stop larping. Lock in.**

Gen Z voice task agent for the Sarvam Year-End Hackathon (Track: *Stop Procrastinating*).
Name the task you've been delaying — by voice or text — → light Gen Z roast → 3 concrete steps → first action → 25-min lock-in timer (coming) → aura + streak.

**Demo:** *"Bro I need study RAG, I keep scrolling"* → *"No larping. Lock in. 25 min. Step 1: embeddings quiz now."*

## Sarvam product map — all 3 live ✅

| Product | Model | Endpoint | Status | Code |
|---------|-------|----------|--------|------|
| **Sarvam 105B** (Token Factory) | `sarvam-105b-conversations` | `/v1/chat/completions` | ✅ **Live** — bot-state-aware roast + plan JSON | `backend/services/sarvam_llm.py` |
| **Saaras STT** | `saaras:v4` | `/speech-to-text` | ✅ **Live** — voice in, auto-detect Hinglish/Hindi/English | `backend/services/sarvam_stt.py` |
| **Bulbul TTS** | `bulbul:v4-flash` | `/text-to-speech` | ✅ **Live** — coach voice out, base64 WAV | `backend/services/sarvam_tts.py` |

Verified live: Bulbul spoke *"No larping. Lock in. 25 minutes. Start now."* → Saaras transcribed it back word-perfect. Every adapter has mock fallback + 30s timeout and never raises.

## How it works

```
voice ──POST /voice-task──> Saaras saaras:v4 ──transcript──> Sarvam 105B roast+plan ──> JSON
text  ──POST /task────────────────────────────────────────────^
coach text ──POST /roast-voice──> Bulbul bulbul:v4-flash ──> base64 WAV
```

**Bot behaviour system** (deterministic, `backend/bot.py`): score from done/delayed streak input.

| Score | Male | Female | Behaviour |
|-------|------|--------|-----------|
| 70–100 | **Locked In Bot** | **Girl Boss** | No roast — pure hype |
| 30–69 | **Performative Bot** | **Performative Girlie** | Medium callout for fake-busy |
| 0–29 | **Cooked Bot** | **Girlllll** | Strong roast |

Controls: roast slider 0–100, swear filter (default ON, no profanity ever), character male/female.
Everyday task agent classifies the task (draft/quiz/flashcards/list/summary/schedule) into a concrete `first_step_done`. No auto-send of anything — you approve external actions.

## Setup

```bash
python -m venv .venv
.venv\Scripts\activate        # Windows
pip install -r requirements.txt

copy .env.example .env         # paste your key from https://indus.sarvam.ai
# SARVAM_API_KEY=your_key_here
```

## Run

```bash
uvicorn backend.main:app --reload
# Swagger UI: http://127.0.0.1:8000/docs
```

No key? Mock mode works out of the box:

```bash
set USE_MOCK_SARVAM=true && uvicorn backend.main:app --reload
```

## Try it (curl)

```bash
# text task -> roast + steps + first action + bot state
curl -X POST http://127.0.0.1:8000/task -H "Content-Type: application/json" ^
  -d "{\"task\": \"study RAG embeddings, I keep scrolling\", \"roast_intensity\": 70, \"tasks_delayed\": 2}"

# voice task -> Saaras transcript -> roast + plan
curl -X POST http://127.0.0.1:8000/voice-task -F "file=@your_voice.wav"

# coach roast -> Bulbul voice (base64 WAV)
curl -X POST http://127.0.0.1:8000/roast-voice -H "Content-Type: application/json" ^
  -d "{\"text\": \"No larping. Lock in. 25 minutes.\"}"
```

## Test

```bash
python -m pytest backend/tests -v    # 13 tests, all mock mode — zero credits
```

## Roadmap

- **M1 (Dec 25)** ✅ FastAPI skeleton, 105B roast/plan, mock mode, tests
- **Part 2 (Dec 25)** ✅ Saaras voice in, Bulbul voice out, bot states, slider/filter/character, everyday task agent
- **M3 (Dec 28)** React UI, 25-min timer, streaks
- **M4 (Dec 29–30)** Cards, mascot LOCKY, state-based visual evolution (Cooked / Performative / Locked In looks, aura, backgrounds), demo video

## Team

Solo — Zain ([@zain22972](https://github.com/zain22972))
