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
| **Bulbul TTS** | `bulbul:v4-flash` | `/text-to-speech` | ✅ **Live** — coach voice out, base64 WAV (`hi-IN` for Hinglish/Hindi, `en-IN` for English) | `backend/services/sarvam_tts.py` |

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

Controls: **language** (English / Hinglish / हिंदी, default Hinglish), roast slider 0–100 (controls roast heat), swear filter (default ON = zero swears; OFF allows mild Gen Z / Hinglish swears like *damn, hell, crap, bakwaas* — slurs, hate and strong profanity are always banned), character male/female.
Language rules: **Hinglish** = Hindi + English mix in Roman script only; **हिंदी** = Devanagari script; **English** = English. The roast/cheer, all 3 steps and `first_step_done` follow the selected language. **Saaras transcript is preserved exactly as spoken** (never translated/rewritten); Bulbul speaks Hinglish/Hindi with `hi-IN` and English with `en-IN`.
Everyday task agent classifies the task (draft/quiz/flashcards/list/summary/schedule) into a concrete `first_step_done` in the selected language. No auto-send of anything — you approve external actions.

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

Mobile-first dark-neon Gen Z single page: **LOCK IN** header, hero mascot with speech-bubble roast/cheer, chat-style task composer + big mic button, tabs **🔒 Lock In · 🃏 Cards · 🔔 Roasts · 📊 Stats**.

- Controls: **language toggle** (Hinglish default · हिंदी · English), character male/female toggle, roast slider 0–100 (`Soft · Gen Z · Savage`), swear filter (ON default = zero swears; OFF = mild Gen Z swears allowed, no slurs/hate), Done / Delayed / Streak steppers.
- Result: 3-step checklist, **FIRST STEP — DO THIS RIGHT NOW** box with task type, ▶ **Play roast voice** (Bulbul base64 WAV, locale follows language).
- 25-min focus timer: start / pause / resume / reset → pausing triggers a performative warning → **DONE — CLAIM AURA** awards aura + streak and opens a session pack.
- Cards: original LOCKY mascot evolves by state (same character identity — only expression, outfit, background, aura change):

| State | Look | Background | Aura | Card rarity |
|-------|------|------------|------|-------------|
| **Cooked Bot / Girlllll** | Messy burnt hoodie, tired face, headphones askew | Red/orange fire + smoke | Low aura | Common |
| **Performative Bot / Performative Girlie** | Stylish jacket, sunglasses + headphones, coffee & planner props | Yellow/purple | Medium aura | Rare |
| **Locked In Bot / Girl Boss** | Sharp suit, confident grin, gold-framed sunglasses | Gold/green rays + particles | High aura | Epic (Legendary on streak) |

- Collection binder, pack-open reveal with glow by rarity, share buttons (Copy / WhatsApp / X / LinkedIn), copy with `@SarvamAI` + `@SarvamForDevs`.
- Progress (aura, streak, sessions, cards) persists in `localStorage`. URL demo params: `?demo=cooked`, `?demo=performative`, `?demo=locked`, `?character=female`, `?language=hindi|english|hinglish`, `?seed=1`, `?tab=cards` or `?tab=roasts`.

### 🌐 Language + swear filter

| Toggle | Roast / cheer / steps / first step | Bulbul | Saaras transcript |
|---|---|---|---|
| **Hinglish** (default) | Hindi + English mix in Roman script only (no Devanagari) | `hi-IN` | preserved as spoken |
| **हिंदी** | Hindi in Devanagari script (only acronyms like DBMS/SQL stay Latin) | `hi-IN` | preserved as spoken |
| **English** | English | `en-IN` | preserved as spoken |

- Swear filter **ON** = zero swears, not even mild ones. **OFF** = mild Gen Z swears + Hinglish slang allowed for flavour (`damn, hell, crap, bhai, yaar, bakwaas`); strong/explicit profanity, slurs, hate and targeted abuse remain forbidden. The roast slider still controls intensity; the filter always wins.
- Backend validates the selected output language/script (mixed-script words like `बhai` trigger a retry, then mock fallback), so tests stay honest about `source`.
- Real verified: Hinglish Cooked Bot (filter ON, clean Roman Hinglish), Hinglish Cooked (filter OFF, mild slang `bakwaas`), Hindi Girl Boss (Devanagari hype, only DBMS/SQL Latin), Bulbul `hi-IN` WAV for Hinglish + Hindi.
- Prompt copy lives in `backend/services/sarvam_llm.py`; first-step translations in `backend/bot.py`; frontend labels in `frontend/src/lib/language.ts`.

### 🔔 Roast reminders — Zomato-style notifications (`Roasts` tab)

Deterministic order-status-style nudges (no LLM credits): **"Cooked Bot watching."**, roast → hype by your state, a bottom toast card with **LOCK IN NOW →** CTA, plus optional desktop notification.

- **Browser opt-in:** tap **🔔 Enable browser alerts** → browser permission prompt. Denied/unsupported browsers still get in-app toasts and auto reminders.
- **Triggered while the tab is open:** tap **Delayed**, timer not started after 2 min, idle 10 min with a task, or streak still open at 8 PM.
- **Frequency cap:** max **3 auto roasts per rolling hour** with a **10-min gap** between sends; quota dots + countdown shown. Manual **Send a demo roast** buttons bypass quiet hours and don't consume quota.
- **Quiet hours:** ON by default **22:00 → 07:00** local (overnight windows supported, editable with time pickers, toggleable). Auto roasts pause and show "paused until 07:00"; demos still fire.
- Tone by state: Cooked Bot / Girlllll = **STRONG**, Performative Bot / Girlie = **MEDIUM**, Locked In Bot / Girl Boss = **HYPE** (never roasts).
- **Limit:** runs only while the tab is open — no push server/service worker yet (closed-tab reminders would need a later PWA push setup).

### Run frontend

```bash
cd frontend
npm install
copy .env.example .env     # VITE_API_URL=http://127.0.0.1:8000 (default already works)
npm run dev                # http://localhost:5173  (or 127.0.0.1 — both CORS-allowed)
npm run build              # tsc --noEmit && vite build
npm run preview            # serve production build on :5173
npm test                   # node --test tests/... (23 tests: 19 notifications + 4 language)
```

### Demo flow (backend + frontend)

1. Start backend: `uvicorn backend.main:app --host 127.0.0.1 --port 8000`.
2. Start frontend: `cd frontend && npm run dev` → open `http://localhost:5173`.
3. Language defaults to **Hinglish** (toggle English / हिंदी in **TUNE YOUR BOT**). Choose character + tap **Delayed** up to 3 → bot becomes **Cooked Bot / Girlllll** → type or 🎙 record *"Bro mujhe RAG embeddings padhna hai, main scroll kar raha hoon"* → send.
4. Real 105B returns roast + 3 steps + first step in Hinglish. Tap **▶ Play roast voice** to hear Bulbul (`hi-IN`).
5. Tap **▶ START** (25:00), try **⏸ PAUSE** to see the warning, then **✓ DONE — CLAIM AURA** → tap pack → **EPIC PULL!** → card added to binder.
6. Tap **हिंदी**, switch character = Female, raise **Done** + **Streak** → **Girl Boss** gold/green state, pure Devanagari hype, no roast. Filter toggle flips ON (zero swears) / OFF (mild Gen Z swears OK).

### Screenshots (real 105B flows)

| Desktop — Cooked Bot (live 105B) | Mobile — Girl Boss female (live 105B) |
|---|---|
| ![desktop cooked](docs/screenshots/desktop-cooked-real.png) | ![mobile girl boss](docs/screenshots/mobile-girlboss-female-real.png) |

| Mobile — Cooked | Pack opened | Binder (all rarities) |
|---|---|---|
| ![mobile cooked](docs/screenshots/mobile-cooked.png) | ![pack](docs/screenshots/mobile-pack-opened.png) | ![binder](docs/screenshots/mobile-binder.png) |

| Mobile — Roast reminders (quiet hours + toast) | Mobile — Hinglish Cooked (real 105B) | Mobile — हिंदी Girl Boss (real 105B) |
|---|---|---|
| ![roast toast](docs/screenshots/mobile-roast-toast.png) | ![hinglish cooked](docs/screenshots/mobile-hinglish-cooked-real.png) | ![hindi girl boss](docs/screenshots/mobile-hindi-girlboss-real.png) |

## Deploy (live demo) — Render backend + Vercel frontend

Free tier only. Deploy **backend first** so you have its URL for the frontend env var.

### 1) Backend → Render (Web Service)

1. Go to https://dashboard.render.com → **New +** → **Web Service**.
2. Connect GitHub → pick **zain22972/lockin** (make sure the repo is public).
3. Settings:
   - **Name:** `lockin-api` (any)
   - **Root Directory:** leave empty (repo root)
   - **Runtime:** Python 3
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn backend.main:app --host 0.0.0.0 --port $PORT`
   - **Instance Type:** Free
4. **Environment Variables** (Advanced → Add Environment Variable):
   - `SARVAM_API_KEY` = your real key from https://indus.sarvam.ai
   - `CORS_ORIGINS` = your Vercel URL from step 2, e.g. `https://lockin.vercel.app` (comma-separate multiple; you can add it after Vercel gives you the domain)
   - `CORS_ORIGIN_REGEX` = `https://.*\.vercel\.app` (optional — allows Vercel preview URLs)
   - Leave `USE_MOCK_SARVAM` unset (or `false`).
5. Click **Create Web Service** → wait for **Live**. Copy the URL `https://<name>.onrender.com`.
6. Verify: open `https://<name>.onrender.com/health` → `{"status":"ok",...}`. Free instances sleep; the first request takes ~30–50 s to wake.

### 2) Frontend → Vercel (Vite static)

1. Go to https://vercel.com → **Add New…** → **Project**.
2. Import **zain22972/lockin**.
3. Configure:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite` (auto-detected; `frontend/vercel.json` sets build `npm run build`, output `dist`)
   - **Install Command:** `npm install` (default)
4. **Environment Variables:** `VITE_API_URL` = `https://<name>.onrender.com` (no trailing slash). Add for Production (and Preview if you want).
5. Click **Deploy** → copy the live URL `https://<app>.vercel.app`.
6. Go back to Render → your service → **Environment** → set/update `CORS_ORIGINS=https://<app>.vercel.app` (and re-deploy if Render asks). If you set `CORS_ORIGIN_REGEX`, preview deploys work too.
7. Smoke test on the live URL: open it on mobile → send a task → hear roast voice → start timer → open a pack. Voice needs **HTTPS** (Vercel provides it) and mic permission.

### Env var cheat sheet

| Where | Variable | Value |
|---|---|---|
| Render | `SARVAM_API_KEY` | real key (secret, never commit) |
| Render | `CORS_ORIGINS` | `https://<app>.vercel.app` |
| Render | `CORS_ORIGIN_REGEX` | `https://.*\.vercel\.app` (optional previews) |
| Vercel | `VITE_API_URL` | `https://<name>.onrender.com` |
| Local backend `.env` | `SARVAM_API_KEY` | real key; leave CORS vars unset |
| Local frontend `.env` | `VITE_API_URL` | `http://127.0.0.1:8000` |

### Demo script

See **[DEMO_SCRIPT.md](DEMO_SCRIPT.md)** — a 60-second recording script (voice task → real 105B roast → Bulbul voice → timer → card pack → roast reminder toast) with backup notes.

### Live demo checklist

- [ ] `GET https://<name>.onrender.com/health` returns ok
- [ ] Vercel URL loads and calls the Render API without CORS errors
- [ ] One live `/task`, `/voice-task` (mic allowed), `/roast-voice` work
- [ ] Roasts tab: enable browser alerts, send demo toast, quiet-hours/cap visible
- [ ] Paste `https://<app>.vercel.app` into the leaderboard form + README top

## Test

```bash
python -m pytest backend/tests -v    # 25 tests, all mock mode — zero credits (language, filter, CORS, flows)
cd frontend && npm run build         # TypeScript check + Vite production build
cd frontend && npm test              # 23 tests (notifications 19 + language rules 4)
```

## Roadmap

- **M1 (Dec 25)** ✅ FastAPI skeleton, 105B roast/plan, mock mode, tests
- **Part 2 (Dec 25)** ✅ Saaras voice in, Bulbul voice out, bot states, slider/filter/character, everyday task agent
- **M3 (Dec 28)** ✅ React UI, 25-min timer with pause warning, streaks, aura, localStorage
- **Part 3 (Dec 28)** ✅ Mascot LOCKY state evolution, collectible cards + pack opening + binder + share, screenshots, README
- **Part 4 (Dec 29–30)** ✅ Zomato-style roast reminders (opt-in, toast, 3/hr cap, quiet hours), deploy prep (Render + Vercel), 60-sec demo script, leaderboard Building update
- **Language fix (Dec 30)** ✅ English / Hinglish / हिंदी toggle (default Hinglish), localized roast/cheer/steps/first step, Bulbul `hi-IN`/`en-IN`, preserved Saaras transcript, swear filter ON zero vs OFF mild Gen Z, real-verified Hinglish Cooked + Hindi Girl Boss
- **Submit (Dec 30)** Final leaderboard submission: paste live link + demo video, add social posts, product feedback form

## Team

Solo — Zain ([@zain22972](https://github.com/zain22972))
