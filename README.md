# LOCK IN 🔒

**Stop larping. Lock in.**

Gen Z voice task agent for the Sarvam Year-End Hackathon (Track: *Stop Procrastinating*).
Name the task you've been delaying — by voice or text — → light Gen Z roast → 3 concrete steps → first action → 25-min lock-in timer → aura, streak & collectible cards.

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

## Frontend (React + Vite + TS)

Mobile-first dark-neon Gen Z single page: **LOCK IN** header, hero mascot with speech-bubble roast/cheer, chat-style task composer + big mic button, tabs **🔒 Lock In · 🃏 Cards · 📊 Stats**.

- Controls: character male/female toggle, roast slider 0–100 (`Soft · Gen Z · Savage`), swear filter (ON by default), Done / Delayed / Streak steppers.
- Result: 3-step checklist, **FIRST STEP — DO THIS RIGHT NOW** box with task type, ▶ **Play roast voice** (Bulbul base64 WAV).
- 25-min focus timer: start / pause / resume / reset → pausing triggers a performative warning → **DONE — CLAIM AURA** awards aura + streak and opens a session pack.
- Cards: original LOCKY mascot evolves by state (same character identity — only expression, outfit, background, aura change):

| State | Look | Background | Aura | Card rarity |
|-------|------|------------|------|-------------|
| **Cooked Bot / Girlllll** | Messy burnt hoodie, tired face, headphones askew | Red/orange fire + smoke | Low aura | Common |
| **Performative Bot / Performative Girlie** | Stylish jacket, sunglasses + headphones, coffee & planner props | Yellow/purple | Medium aura | Rare |
| **Locked In Bot / Girl Boss** | Sharp suit, confident grin, gold-framed sunglasses | Gold/green rays + particles | High aura | Epic (Legendary on streak) |

- Collection binder, pack-open reveal with glow by rarity, share buttons (Copy / WhatsApp / X / LinkedIn), copy with `@SarvamAI` + `@SarvamForDevs`.
- Progress (aura, streak, sessions, cards) persists in `localStorage`. URL demo params: `?demo=cooked`, `?demo=performative`, `?demo=locked`, `?character=female`, `?seed=1`, `?tab=cards`.

### Run frontend

```bash
cd frontend
npm install
copy .env.example .env     # VITE_API_URL=http://127.0.0.1:8000 (default already works)
npm run dev                # http://localhost:5173  (or 127.0.0.1 — both CORS-allowed)
npm run build              # tsc --noEmit && vite build
npm run preview            # serve production build on :5173
```

### Demo flow (backend + frontend)

1. Start backend: `uvicorn backend.main:app --host 127.0.0.1 --port 8000`.
2. Start frontend: `cd frontend && npm run dev` → open `http://localhost:5173`.
3. Choose character + tap **Delayed** up to 3 → bot becomes **Cooked Bot / Girlllll** → type or 🎙 record *"study RAG embeddings, I keep scrolling"* → send.
4. Real 105B returns roast + 3 steps + first step. Tap **▶ Play roast voice** to hear Bulbul.
5. Tap **▶ START** (25:00), try **⏸ PAUSE** to see the warning, then **✓ DONE — CLAIM AURA** → tap pack → **EPIC PULL!** → card added to binder.
6. Raise **Done** + **Streak** (and character = Female) → **Girl Boss** gold/green state, pure hype, no roast.

### Screenshots (real 105B flows)

| Desktop — Cooked Bot (live 105B) | Mobile — Girl Boss female (live 105B) |
|---|---|
| ![desktop cooked](docs/screenshots/desktop-cooked-real.png) | ![mobile girl boss](docs/screenshots/mobile-girlboss-female-real.png) |

| Mobile — Cooked | Pack opened | Binder (all rarities) |
|---|---|---|
| ![mobile cooked](docs/screenshots/mobile-cooked.png) | ![pack](docs/screenshots/mobile-pack-opened.png) | ![binder](docs/screenshots/mobile-binder.png) |

## Test

```bash
python -m pytest backend/tests -v    # 13 tests, all mock mode — zero credits
cd frontend && npm run build         # TypeScript check + Vite production build
```

## Roadmap

- **M1 (Dec 25)** ✅ FastAPI skeleton, 105B roast/plan, mock mode, tests
- **Part 2 (Dec 25)** ✅ Saaras voice in, Bulbul voice out, bot states, slider/filter/character, everyday task agent
- **M3 (Dec 28)** ✅ React UI, 25-min timer with pause warning, streaks, aura, localStorage
- **Part 3 (Dec 28)** ✅ Mascot LOCKY state evolution, collectible cards + pack opening + binder + share, screenshots, README
- **M4 (Dec 29–30)** Demo video, optional polish (share card image, real mic test on phone)

## Team

Solo — Zain ([@zain22972](https://github.com/zain22972))
