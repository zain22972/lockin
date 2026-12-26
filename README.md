# LOCK IN 🔒

**Stop larping. Lock in.**

> **▶ Live demo: [lockin-ten-weld.vercel.app](https://lockin-ten-weld.vercel.app)**

Gen Z voice accountability & agentic planning co-pilot — built for the **Sarvam Year-End Hackathon** (Track: *Stop Procrastinating*). Say the task you keep delaying (by voice or text, in 7 Indian languages) → Sarvam 105B roasts you and plans it → a timed Lock In checklist, Focus Timer, Co-op Squad rooms and 30 collectible holographic cards.

![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-Python-009688?logo=fastapi&logoColor=white)
![Sarvam](https://img.shields.io/badge/Sarvam%20AI-8%2F11%20products-d4ff3f)
![Vercel](https://img.shields.io/badge/Deployed-Vercel-000?logo=vercel&logoColor=white)
![Tests](https://img.shields.io/badge/tests-150%2B%20unit%20%C2%B7%20E2E%20%C2%B7%20API-3dffa8)

**Demo line:** *"Bro I need study RAG, I keep scrolling"* → *"No larping. Lock in. 25 min. Step 1: embeddings quiz now."*

---

## 🎬 Demo videos

| Video 1 — Lock In in action | Video 2 — 7 languages + Co-op Squad |
|---|---|
| [![Watch demo video 1](https://img.youtube.com/vi/5XpcFj9KyNU/hqdefault.jpg)](https://youtube.com/shorts/5XpcFj9KyNU) | [![Watch demo video 2](https://img.youtube.com/vi/P6Nngq0z2wc/hqdefault.jpg)](https://youtube.com/shorts/P6Nngq0z2wc) |

▶ **[Video 1 on YouTube](https://youtube.com/shorts/5XpcFj9KyNU?feature=share)** · ▶ **[Video 2 on YouTube](https://youtube.com/shorts/P6Nngq0z2wc?feature=share)**

---

## 📸 Screenshots

| Desktop — bright two-column Lock In (1440×900) | Desktop — plan beside the character |
|---|---|
| ![desktop composer](docs/screenshots/1440x900-12-desktop-composer-cta.png) | ![desktop plan](docs/screenshots/1440x900-13-desktop-plan-2col.png) |

| Desktop — glass top bar | Desktop — footer visit counter |
|---|---|
| ![desktop glass topbar](docs/screenshots/1440x900-14-desktop-glass-topbar.png) | ![desktop visits](docs/screenshots/1440x900-15-visit-counter.png) |

| Mobile — composer right under the character (390×844) | Mobile — glass top bar |
|---|---|
| ![mobile composer](docs/screenshots/390x844-11-composer-cta.png) | ![mobile glass topbar](docs/screenshots/390x844-12-mobile-glass-topbar.png) |

| Mobile — toasts as cards | Mobile — visit counter |
|---|---|
| ![mobile toast](docs/screenshots/390x844-14-toast-card.png) | ![mobile visits](docs/screenshots/390x844-15-visit-counter.png) |

| Mobile — Lock In plan + source badge | Mobile — boss verdict before claiming |
|---|---|
| ![mobile plan](docs/screenshots/390x844-02-lockin-plan-badge.png) | ![mobile boss verdict](docs/screenshots/390x844-04-boss-verdict.png) |

| Mobile — aura momentum ledger | Mobile — Co-op Squad room |
|---|---|
| ![mobile aura ledger](docs/screenshots/390x844-06-aura-ledger.png) | ![mobile squad](docs/screenshots/390x844-07-squad-room.png) |

| Mobile — Customize Bot drawer | Mobile — card pack drop |
|---|---|
| ![mobile customize](docs/screenshots/390x844-08-customize-drawer.png) | ![mobile pack drop](docs/screenshots/390x844-05-pack-drop.png) |

| Desktop — Sarvam Labs (Document AI token budget, Dictate, Mayura) | Desktop — mini timer + cards |
|---|---|
| ![desktop labs](docs/screenshots/1440x900-10-doc-ai-token-budget.png) | ![desktop mini timer](docs/screenshots/1440x900-03-mini-timer-cards.png) |

| Desktop — challenge link | 360×740 small-phone layout |
|---|---|
| ![desktop challenge](docs/screenshots/1440x900-09-challenge-link.png) | ![360 composer](docs/screenshots/360x740-11-composer-cta.png) |

---

## 🌐 Languages (7) — Sarvam Indic 10B + Saaras + Bulbul

| Language | Code | Voice | Translation (Mayura) |
|---|---|---|---|
| Hyderabadi (Roman slang) | `hyderabadi` | `hi-IN` | ✅ |
| Hinglish | `hinglish` | `hi-IN` | ✅ |
| हिंदी Hindi | `hindi` | `hi-IN` | ✅ |
| English | `english` | `en-IN` | ✅ |
| ಕನ್ನಡ Kannada | `kannada` | `kn-IN` | ✅ |
| മലയാളം Malayalam | `malayalam` | `ml-IN` | ✅ |
| తెలుగు Telugu | `telugu` | `te-IN` | ✅ |

Roasts, plans, check-in nudges, Co-op squad nudges and Bulbul speech all follow the selected language; male and female coach voices are gender-matched. Switching language translates the existing roast/plan instead of regenerating it.

---

## 🧰 Tech stack

| Layer | What we used |
|---|---|
| **Frontend** | React 19 + TypeScript, Vite, custom CSS (neon Gen Z design system, mobile-first 360/390 → desktop 1440), Web Speech API (voice input fallback), Notification API + `lib/mobile-alerts.ts` in-app fallback, Server-Sent Events for live agent streaming, `localStorage`/`sessionStorage` for binder, timer and BYOK key |
| **Backend** | Python, FastAPI + Uvicorn, Pydantic v2, httpx, SQLite (persistent Co-op rooms), SSE streaming, JSON-file visit counter |
| **AI — Sarvam AI** | `sarvam-105b-conversations` (roast + plan), `saaras:v4` (STT), `bulbul:v4-flash` (TTS), Sarvam Vision Document AI, Mayura Translate, Sarvam Prism (`/v2/systemone`), Dictate, Samvaad Voice Agents (skeleton) |
| **Docs** | `pypdf`, `python-docx`, `python-multipart` (local extraction fallback + token budget) |
| **Tests** | Vitest (86 unit), Playwright (30 E2E, mocked API), pytest (64 API) |
| **Deploy** | Vercel (frontend, auto-deploy on `main`), FastAPI on any Python host (Render/Railway/Manus) for the backend |

---

## Sarvam product map — 8/11 products live ✅

| Product | Model | Endpoint | Status | Code |
|---------|-------|----------|--------|------|
| **Sarvam 105B** (Token Factory) | `sarvam-105b-conversations` | `/v1/chat/completions` | ✅ **Live** — bot-state-aware roast + plan JSON | `backend/services/sarvam_llm.py` |
| **Saaras STT** | `saaras:v4` | `/speech-to-text` | ✅ **Live** — voice in, auto-detect Hinglish/Hindi/English | `backend/services/sarvam_stt.py` |
| **Bulbul TTS** | `bulbul:v4-flash` | `/text-to-speech` | ✅ **Live** — coach voice out, base64 WAV (`hi-IN` for Hyderabadi/Hinglish/Hindi, `en-IN` for English) | `backend/services/sarvam_tts.py` |
| **Sarvam Document AI** (Sarvam Vision) | `sarvam-vision-v1` | `/doc-ai/v1/job/parse`, `/status`, `/results` | 🧪 **Skeleton (mock-ready + local extraction)** — PDF/DOCX/TXT/MD/image notes → Lock In task | `backend/services/sarvam_doc_ai.py`, `backend/routes/sarvam_labs.py` |
| **Sarvam Voice Agents** (Samvaad) | `saaras:v4` + `sarvam-105b-conversations` + `bulbul:v4-flash` | `https://apps.sarvam.ai/api/*` + `sarvam-conv-ai-sdk` | 🧪 **Skeleton + Agentic Planner** — accountability caller blueprint + `POST /agent/plan` & SSE `POST /agent/plan/stream` cooking/task planner | `backend/services/sarvam_agent.py`, `backend/routes/sarvam_labs.py` |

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

Controls live in the **🎛 Customize drawer**: character (male bot / female bot), language (Hyderabadi / Hinglish / हिंदी / English), **roast tier**, roast intensity slider 0–100, theme (Midnight / Neon / Sunset), bot look, check-in interval, voice preview and demo steppers.

- **Voice + persona mapping:** male = `sharp_funny` (sharper, funnier), female = `supportive_tough_love` (supportive tough-love hype). The bot's gender picks a documented Bulbul speaker for the selected language:

| Bot | Hyderabadi / Hinglish | हिंदी | English |
|---|---|---|---|
| Male (`sharp_funny`) | `sunny_enhi_customer` | `shubh_hi_customer` | `shubh_en_recovery` |
| Female (`supportive_tough_love`) | `simran_enhi_customer` | `aparna_hi_customer` | `aparna_en_companion` |

- **Roast tiers** (sent as optional `roast_tier` + `persona` on `/task`, `/voice-task`, `/roast-voice`; old requests still work):
  - **Clean** (default) — zero swears.
  - **Mild / Spicy** — mild Gen Z + Hyderabadi gaali.
  - **Unfiltered** — mild profanity allowed.
  - Slurs, hate and attacks on identity, body or mental health are always blocked, in every tier.
- Language rules: **Hyderabadi** (default) = Hyderabadi Hindi with local slang (`bhai, kaiku, hau, nakko, light le`) in Roman script only; **Hinglish** = Hindi + English mix in Roman script only; **हिंदी** = Devanagari script; **English** = English. The roast/cheer, all 3 steps and `first_step_done` follow the selected language. **Saaras transcript is preserved exactly as spoken** (never translated/rewritten); Bulbul speaks Hyderabadi/Hinglish/Hindi with `hi-IN` and English with `en-IN`.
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

Mobile-first dark-neon Gen Z single page: **LOCK IN** header, hero mascot with speech-bubble roast/cheer, chat-style task composer + quick-start task chips + big mic button, tabs **🔒 Lock In · 👥 Squad · 🃏 Cards · 🧪 Labs · 🔔 Roasts · 📊 Stats**.

- Controls live in the **Customize drawer** (header button): language (Hyderabadi default · Hinglish · हिंदी · English), character male/female, roast tier, roast slider 0–100, theme, per-bot wardrobe, check-in interval and voice preview.
- Result: 3-step checklist, **FIRST STEP — DO THIS RIGHT NOW** box with task type, ▶ **Play roast voice** (Bulbul base64 WAV, locale follows language).
- Focus timer: presets 5 / 15 / 25 / 45 / 60 min + custom 1–180 min, start / pause / resume / reset → pausing changes the mascot to a side-eye glitch → **DONE — CLAIM AURA** awards momentum + streak and opens a card pack.
- Cards: original LOCKY mascot evolves by state (same character identity — only expression, outfit, background, aura change):

| State | Look | Background | Aura | Card rarity |
|-------|------|------------|------|-------------|
| **Cooked Bot / Girlllll** | Messy burnt hoodie, tired face, headphones askew | Red/orange fire + smoke | Low aura | Common |
| **Performative Bot / Performative Girlie** | Stylish jacket, sunglasses + headphones, coffee & planner props | Yellow/purple | Medium aura | Rare |
| **Locked In Bot / Girl Boss** | Sharp suit, confident grin, gold-framed sunglasses | Gold/green rays + particles | High aura | Epic (Legendary on streak) |

- Collection binder, pack-open reveal with glow by rarity, share buttons (Copy / WhatsApp / X / LinkedIn), copy with `@SarvamAI` + `@SarvamForDevs`.
- **Always-Visible Pre-Flight Lock In Checklist** (`components/LockInChecklist.tsx`): immediately visible on the Lock In tab with progress tracking, checkable rituals, and a custom step adder; active AI/Agentic plans also include a checkable Ingredients/Prep list and custom step adder.
- **Agentic Co-Pilot & Cooking Plan Builder** (`components/AgenticPlanner.tsx`, `POST /agent/plan`, SSE `POST /agent/plan/stream`): speak or type any goal — including cooking plans (*"make masala maggi with cheese and egg in 12 min"*, *"35 min Hyderabadi chicken biryani"*), study sprints, coding, or workouts — to stream an ingredients/prep checklist, 3 timed steps, agent tool actions, and a **Load Plan & Start Timer Now** button. Uses browser Web Speech API with automatic fallback to backend **Sarvam Saaras STT** (`/voice-task`) when offline/blocked or when a BYOK Sarvam key is set.
- **Multi-Person Co-op Lock In Squad Rooms** (`components/CoopRoomPanel.tsx`, `backend/routes/coop.py`): create or join a live squad room via code or shareable `?room=LOCK-XXXX` invite link so friends can lock in together, sync task/checklist/timer status in real time, send quick or custom nudges, add a demo buddy for solo testing, and earn Series 2 Squad card drops.
- **30-Card Series 1 & Series 2 Binder + Available Cards Browser** (`lib/cards.ts`, `components/CardBinder.tsx`, `components/CardView.tsx`): 30 visually distinct collectible cards (Series 1 `#01`–`#18` + Series 2 `#19`–`#30` Squad, Kitchen & Hustle including *Midnight Chef*, *Biryani After Shipping*, *Co-Op Wingman*, *Agentic Architect*, *Squad Sovereign*, *Sarvam Grandmaster*), each with custom mascot wardrobe/emblem art, My Binder vs **Available (30)** browser, Series 1/2 filters, instant search, free **Claim Starter Pack** drop, clickable locked-card unlock previews, holographic foil sheen, and 3D inspect tilt.
- **Sarvam Labs tab** (`components/SarvamLabsPanel.tsx`): interactive mock-ready workspace for the **Sarvam Document AI** skeleton (upload PDF/DOCX/TXT/MD/image with local text extraction or sample syllabus → parse → 1-click **Send to Lock In**) and **Sarvam Voice Agents (Samvaad)** skeleton (readiness status, tailored agent blueprint, `sarvam-conv-ai-sdk` Python snippet, and simulated call preview).
- **BYOK Sarvam API Key (optional):** enter a per-session key in the Customize drawer (`X-Sarvam-Api-Key`, stored only in `sessionStorage`) to test live Sarvam endpoints without modifying server env vars.
- Progress (aura, streak, sessions, cards) persists in `localStorage`. URL demo params: `?demo=cooked`, `?demo=performative`, `?demo=locked`, `?character=female`, `?language=hyderabadi|hinglish|hindi|english`, `?seed=1`, `?tab=squad`, `?tab=cards`, `?tab=labs`, `?tab=roasts`, or `?room=LOCK-XXXX`.

### 🌐 Language + roast tiers

| Toggle | Roast / cheer / steps / first step | Bulbul | Saaras transcript |
|---|---|---|---|
| **Hyderabadi** (default) | Hyderabadi Hindi with local slang in Roman script only (`bhai, kaiku, hau, nakko, light le`); no Devanagari | `hi-IN` | preserved as spoken |
| **Hinglish** | Hindi + English mix in Roman script only (no Devanagari) | `hi-IN` | preserved as spoken |
| **हिंदी** | Hindi in Devanagari script (only acronyms like DBMS/SQL stay Latin) | `hi-IN` | preserved as spoken |
| **English** | English | `en-IN` | preserved as spoken |

- **Roast tiers** (Customize drawer): **Clean** (default) = zero swears, not even mild ones (`damn, hell, crap, bakwaas, baigan, lanja, dhed`); **Mild / Spicy** = mild Gen Z swears + Hyderabadi gaali-slang allowed (at most one mild word); **Unfiltered** = mild profanity allowed. Strong/explicit profanity, slurs, hate and targeted abuse remain forbidden in every tier. Legacy API callers can still send `swear_filter` ON/OFF (same rules as Clean / Mild). The roast slider controls intensity; the tier/filter rule always wins.
- Backend validates the selected output language/script — Devanagari or mixed-script words like `बhai` in Roman-script languages (Hyderabadi / Hinglish / English), or Latin-only text in हिंदी → retry once, then honest mock fallback.
- Real verified (Hinglish/Hindi runs): Hinglish Cooked Bot (Clean, clean Roman Hinglish), Hinglish Cooked (mild slang `bakwaas`), Hindi Girl Boss (Devanagari hype, only DBMS/SQL Latin), Bulbul `hi-IN` WAV for Hinglish + Hindi. Hyderabadi default is covered by mock + unit tests (script guard, Bulbul locale); no live Hyderabadi recording yet.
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
npm test                   # node tests (notifications + language) + Vitest unit tests
npm run lint               # ESLint (flat config, TS + react-hooks)
npm run test:e2e           # Playwright E2E, backend mocked with page.route (starts Vite if needed)
npm run screenshots        # regenerate docs/screenshots/part5-*.png from a running app
```

### Part 5 — Polish (voice, reminders, timer, wardrobe, cards, momentum)

All tunables live in `frontend/src/lib/config.ts`:

| Area | Module | What it does |
|---|---|---|
| Storage | `lib/storage.ts` | One typed, versioned (`version`) localStorage layer with schema validation, safe fallbacks and migration of old keys (`lockin_progress_v1`, `lockin_reminders_v1`, `lockin_reminders_history_v1` → `lockin_v2_*`). Corrupt JSON never crashes the app. |
| Timer | `lib/timer.ts`, `components/Timer.tsx` | Explicit `idle \| running \| paused \| completed` state derived from timestamps. Presets 5 / 15 / 25 / 45 / 60 min + custom 1–180 min. SVG progress ring, aura, particles. Mascot animation: idle breathing/blink, focus ring, paused glitch + side-eye. Animates transform/opacity only and respects `prefers-reduced-motion`. |
| Momentum | `lib/momentum.ts` | 0–100 score, start 60. +10 timer done, +5 task checked, +10 Teach Back passed, +3 check-in answered; −2 pause beyond the second free pause, −8 abandon, −3 ignored check-in. Abandon/ignore are **pending penalties** with a 2-min grace: acting in time cancels them; `timer_started` cancels abandon, `checkin_answered` clears ignore. Tier hysteresis (good enter 72 / exit 64, bad enter 28 / exit 36) and a recovery bonus after a slump. Pending countdown + event log in Stats. |
| Cards | `lib/cards.ts` | Central drop engine with rarity weights (Common / Rare / Epic / Legendary) and deterministic seeded RNG. Triggers: checklist complete, Teach Back pass, streak milestone (every 3), check-in answered, Boss Fight Revision complete. Idempotent event ids + an `awardedIds` set, so reloads never duplicate cards. |
| Check-ins | `lib/checkins.ts`, `components/CheckinDialog.tsx`, `components/TeachBack.tsx`, `components/BossFight.tsx` | Foreground-only scheduler: interval check-in (1 / 3 / 5 / 10 / 15 min) "Have you started?", checklist nudge ("Aaj ka pehla step…"), Teach Back prompt after checklist completion, and a Boss Fight revision quiz. Hard-expiry timestamps survive reload. |
| Notifications | `lib/notifications.ts` | Permission requested only on a click gesture; native Notification with in-app toast fallback when denied/unsupported. Clicking a notification focuses the tab and deep-links to the timer, checklist, check-in or Teach Back modal. Dedupe keys, cooldown, quiet hours, history cap and timer cleanup on unmount. |
| Transcript | `lib/transcript.ts`, `components/TranscriptPanel.tsx` | Collapsible `<details>` transcript: timestamped user prompts, excuses caught, voice tasks, bot replies and system check-ins. Capped size. |
| Wardrobe | `components/BotDrawer.tsx`, `lib/useDialogFocus.ts`, `components/Mascot.tsx` | Accessible customization drawer (`role="dialog"`, `aria-modal`, focus trap, Esc close, focus restored, backdrop click) holding character, language, roast tier, theme, timer preset and bot look. Glasses (none/round/shades), headphones, hoodie and aura colour are layered SVG stored **per bot** (male/female separately). Editable in Performative (`mid`) and Locked-In (`good`), locked with a reason in Cooked (`bad`). |

**Known limitations**

- Notifications, check-ins and auto reminders only run while the tab is open (no service worker / push server).
- Teach Back and Boss Fight grading is a deterministic client-side heuristic (length + keyword overlap with the task/steps), not an LLM judge — it cannot verify semantic correctness.
- Bulbul speakers are limited to the documented `*_customer` / `*_recovery` / `*_companion` voices mapped per language and gender; no free-form voice picker.
- Pause/abandon penalties are resolved on the next tick or on app start; if the tab is closed past a pending grace period the penalty is applied when the app is reopened.

### Demo flow (backend + frontend)

1. Start backend: `uvicorn backend.main:app --host 127.0.0.1 --port 8000`.
2. Start frontend: `cd frontend && npm run dev` → open `http://localhost:5173`.
3. Language defaults to **Hyderabadi** (Customize drawer: Hinglish / हिंदी / English). Choose character + tap **Delayed** up to 3 → bot becomes **Cooked Bot / Girlllll** → type or 🎙 record *"Bro mujhe RAG embeddings padhna hai, main scroll kar raha hoon"* → send.
4. Real 105B returns roast + 3 steps + first step in Hyderabadi (Roman script with local slang). Tap **▶ Play roast voice** to hear Bulbul (`hi-IN`).
5. Tap **▶ START** (25:00), try **⏸ PAUSE** to see the warning, then **✓ DONE — CLAIM AURA** → tap pack → **EPIC PULL!** → card added to binder.
6. Switch language to **हिंदी**, character = Female, raise **Done** + **Streak** → **Girl Boss** gold/green state, pure Devanagari hype, no roast. Change the roast tier (Clean / Mild / Spicy / Unfiltered) in the Customize drawer to see the filter rules change.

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

### Latest features (`main` — Agentic Planner, Co-op Squad, 30-Card Binder, Labs)

| Desktop — Agentic Co-Pilot (live `sarvam-105b-conversations`) | Desktop — Co-op Lock In Squad Rooms |
|---|---|
| ![main agentic planner](docs/screenshots/main-desktop-agentic-planner.png) | ![main squad rooms](docs/screenshots/main-desktop-squad.png) |

| Desktop — 30-Card Series 1 & 2 Binder | Desktop — Sarvam Labs (Document AI & Samvaad) |
|---|---|
| ![main card binder](docs/screenshots/main-desktop-cards-binder.png) | ![main sarvam labs](docs/screenshots/main-desktop-labs.png) |

| Mobile — Agentic Co-Pilot (390×844) |
|---|
| ![main mobile agentic planner](docs/screenshots/main-mobile-agentic-planner.png) |

### Part 5 screenshots (390×844 mobile, 1440×900 desktop)

| Mobile — Home (Performative) | Mobile — Customization drawer | Mobile — Timer running |
|---|---|---|
| ![part5 mobile home](docs/screenshots/part5-mobile-390-home.png) | ![part5 mobile drawer](docs/screenshots/part5-mobile-390-drawer.png) | ![part5 mobile timer](docs/screenshots/part5-mobile-390-timer-running.png) |

| Mobile — Teach Back | Mobile — Session flow + transcript | Mobile — Stats momentum |
|---|---|---|
| ![part5 mobile teachback](docs/screenshots/part5-mobile-390-teachback.png) | ![part5 mobile session](docs/screenshots/part5-mobile-390-session-flow.png) | ![part5 mobile stats](docs/screenshots/part5-mobile-390-stats.png) |

| Desktop — Home | Desktop — Drawer | Desktop — Session flow |
|---|---|---|
| ![part5 desktop home](docs/screenshots/part5-desktop-1440-home.png) | ![part5 desktop drawer](docs/screenshots/part5-desktop-1440-drawer.png) | ![part5 desktop session](docs/screenshots/part5-desktop-1440-session-flow.png) |

| Desktop — Card drop | Desktop — Stats |
|---|---|
| ![part5 desktop card drop](docs/screenshots/part5-desktop-1440-card-drop.png) | ![part5 desktop stats](docs/screenshots/part5-desktop-1440-stats.png) |

## Deploy (live demo) — Render backend + Vercel frontend

**Live site: [lockin-ten-weld.vercel.app](https://lockin-ten-weld.vercel.app)** — every push to `main` auto-deploys the frontend.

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
python -m pytest -q                  # 42 tests, mock mode — zero credits (language, tiers, speaker map, filter, Co-op rooms, Agentic Planner, Document AI, Samvaad)
cd frontend && npm run lint          # ESLint (flat config) — 0 errors / 0 warnings
cd frontend && npm run build         # tsc --noEmit + Vite production build
cd frontend && npm test              # node tests + Vitest unit tests (timer, momentum, cards, storage, check-ins, transcript)
cd frontend && npm run test:e2e      # Playwright E2E, mocked API (13 specs: main flow, 30-card binder, checklist, agentic cooking plan, Co-op squad, labs, check-ins, drawer a11y)
```

## Roadmap

- **M1 (Dec 25)** ✅ FastAPI skeleton, 105B roast/plan, mock mode, tests
- **Part 2 (Dec 25)** ✅ Saaras voice in, Bulbul voice out, bot states, slider/filter/character, everyday task agent
- **M3 (Dec 28)** ✅ React UI, 25-min timer with pause warning, streaks, aura, localStorage
- **Part 3 (Dec 28)** ✅ Mascot LOCKY state evolution, collectible cards + pack opening + binder + share, screenshots, README
- **Part 4 (Dec 29–30)** ✅ Zomato-style roast reminders (opt-in, toast, 3/hr cap, quiet hours), deploy prep (Render + Vercel), 60-sec demo script, leaderboard Building update
- **Language fix (Dec 30)** ✅ Hyderabadi (default) / Hinglish / हिंदी / English toggle, localized roast/cheer/steps/first step, script guard + honest mock fallback, Bulbul `hi-IN`/`en-IN`, preserved Saaras transcript, swear filter ON zero vs OFF mild Gen Z (replaced in the UI by Clean / Mild-Spicy / Unfiltered roast tiers in Part 5), real-verified Hinglish Cooked + Hindi Girl Boss
- **Part 5 — Polish (Dec 25)** ✅ Versioned storage + migration, timer state machine + animations, momentum engine 0–100, card drop engine, foreground check-ins / Teach Back / Boss Fight, accessible wardrobe drawer with per-bot layered SVG, collapsible transcript, ESLint + Vitest + Playwright E2E, screenshots at 390×844 and 1440×900
- **Submit (Dec 30)** Final leaderboard submission: paste live link + demo video, add social posts, product feedback form

## Team

Solo — Zain ([@zain22972](https://github.com/zain22972))
