# LOCK IN - Sarvam Year-End Hackathon Plan
Track: Stop Procrastinating
Tagline: Stop larping. Lock in.
Dates: Dec 25-30, 2026, online. Zain already registered.

## Product
Gen Z voice task agent. Voice/text task you delay -> light roast, break steps, start 25 min lock in timer, aura points, streak flame, voice coach summary.
Demo: "Bro I need study RAG, I keep scrolling" -> "No larping. Lock in. 25 min. Step 1 embeddings quiz now."

## Sarvam products - core 3 for 30 points
1. Saaras STT saaras:v4 /speech-to-text - voice in Hinglish/Hindi/English
2. Sarvam 105B sarvam-105b /v1/chat/completions Token Factory - roast, plan, JSON tasks
3. Bulbul TTS bulbul:v4-flash /text-to-speech - coach voice out
Extra if time: Mayura Translate code-mixed, Document AI syllabus PDF to tasks.
Code proof: public GitHub, separate files services/sarvam_stt.py, sarvam_llm.py, sarvam_tts.py, model strings clear, .env.example only, no key commit.
Python: pip install sarvamai, base api.sarvam.ai, header api-subscription-key. Docs docs.sarvam.ai. Verify credits/pricing in dashboard after kickoff.

## Points 100, leaderboard 10% final, judges 90%
- 25 Progress: Started 5 public repo + 1 Sarvam API, Building 15 core works live/demo, Shipped 25 README setup + working link/demo video
- 30 Build with Sarvam: 10 each product up to 3, checked in public GitHub
- 15 Build streak: 3/day commit, up to 5 days
- 20 Share: 10 each social post up to 2, tag @SarvamAI @SarvamForDevs, add via Add a social post form
- 10 Product feedback form once, registered email

## Leaderboard update form
Not final submission. Final details on Discord before Dec 30.
Update fields: registered email, name, team name optional max 4, Discord username, GitHub public repo, live link, demo video, products used checkboxes.
Products list: Sarvam 105B, Token Factory, Sarvam Prism, Saaras, Bulbul, Dictate, Mayura/Sarvam Translate, Document AI, Voice Agents, Content Studio, Cowork.
Social post: registered email + post link, X/LinkedIn/Instagram/Threads/YouTube/Facebook/Bluesky/Reddit/Medium/DEV/Hashnode.

## 5 day plan
Dec 25 kickoff: check site/Discord exact rules, repo public, API key, FastAPI+LangGraph skeleton, first Sarvam call, commit, leaderboard Started update, post 1
Dec 26: Saaras voice in, 105B task breakdown, task DB, commit
Dec 27: agent tools quiz/draft/reminder, aura/streak, commit
Dec 28: React UI, Bulbul voice out, timer, Zomato-style roast reminders (bottom toast, browser opt-in, cap + quiet hours), commit, Building update
Dec 29: polish, roast reminder QA + screenshot, README setup, demo video, feedback form, post 2, commit
Dec 30: submit early final, Shipped update, final post if counts

## Stack
Python FastAPI, LangGraph, Sarvam LLM+Saaras+Bulbul, React, SQLite/Supabase.

## Antigravity / agent coding setup
Primary: Google Antigravity App + VS Code extension, CLI agy backup. Download antigravity.google/download, docs antigravity.google/docs
Install CLI Windows PowerShell: irm https://antigravity.google/cli/install.ps1 | iex then agy
Mac/Linux: curl -fsSL https://antigravity.google/cli/install.sh | bash then agy
Sign in Google account, Pro/Ultra if have. Free weekly quota, 1 conversation, Helium/Hydrogen only, can exhaust in 6 days. Backup ready: Codex if ChatGPT Plus, Claude Code if paid Claude, else Grok Build/Devin Desktop free.
Settings: Helium High default, Hydrogen boilerplate, Neon planning if paid, Plan mode multi-file, Sandbox ON, approvals ON, artifacts ON. Allow git status/diff/tests/build only. Never allow rm/push/deploy auto.
Rules: one AGENTS.md in repo root, short. Skills optional later .agents/skills/sarvam-api/SKILL.md. MCP optional, not needed, never commit tokens.
GitHub: create repo yourself, clone, open folder in Antigravity, agent edits/tests, you review diff commit/push daily.
Checklist before Dec25: Git, Python3.11+, Node LTS, VS Code, Antigravity app+extension+CLI, sign in, repo folder, AGENTS.md, .gitignore .env node_modules .venv, .env.example SARVAM_API_KEY=, real key only local .env, smoke prompt list files no edit, initial commit.
Daily loop: Plan milestone, approve, implement one, tests/build/browser verify, review diff, commit push, leaderboard update.

### AGENTS.md copy
Mission LOCK IN FastAPI+LangGraph+React Sarvam Dec25-30, demo ready, working journey first.
Stack backend Python FastAPI Pydantic LangGraph httpx pytest, frontend React Vite TS.
Sarvam official docs only docs.sarvam.ai, do not invent endpoints/models/fields, adapter + mock USE_MOCK_SARVAM=true.
Secrets env only, never hardcode/print/commit SARVAM_API_KEY, .env.example names only.
Architecture backend/ frontend/, typed LangGraph nodes one job, timeout/error fallback, /health, CORS local, no DB/auth/Docker unless approved, small boring code.
Work: plan first multi-file, one milestone, run tests/build/browser, report files/commands/results/issues, ask before deps/delete/architecture/commit/push/deploy, no destructive.
Quality pytest health/main/mock/error, npm build pass, UI loading/empty/success/error mobile, README setup/env/run/architecture/demo/limits.
Demo: one journey, Indic Sarvam value first 30 sec, fallback mock, screenshots/script before stretch.

### First prompt copy
You are senior full-stack pair programmer Sarvam hackathon Dec25-30. Read AGENTS.md.
Product LOCK IN GenZ voice task agent Stop Procrastinating, Stop larping Lock in.
Journey voice/text delayed task -> Saaras transcript -> Sarvam 105B roast+steps JSON -> 25min timer aura streak -> Bulbul coach voice.
Languages Hinglish Hindi English Telugu if easy.
Demo 2 min judges see voice task to plan timer voice out.
Stack FastAPI LangGraph, React Vite TS, Sarvam adapter official docs only, mock mode no key.
Phase1 plan only no code: inspect repo, smallest architecture LangGraph graph, files endpoints schemas env deps risks, milestones M1 backend health mock, M2 real Sarvam Saaras/105B/Bulbul, M3 React journey, M4 polish tests README demo. Acceptance + verify commands. Wait approval.
After approve M1 only stop report files commands start instructions test evidence browser known issues next.
Rules one milestone, no refactor, no DB/auth/Docker, ask commit/push/deploy, never done without tests/build/app check.

## Rules/judging checked Dec24 + Sarvam for coding in VS Code
Correction: VS Code only, use Sarvam for coding, not Antigravity main.
Rules stated: open all, solo/team max4 each register Luma same team name, Dec25-30 online, 8 tracks 8 winners mystery, pick one main track at submit, at least one Sarvam product, public GitHub checked, points 25+30+15+20+10, leaderboard 10% judges full review 90% criteria not stated.
Not stated: exact Dec30 time/timezone, prebuilt/pre-Dec25 code, other AI/APIs allowed, IP/licence/commercial, plagiarism/disqualify/multiple submissions, reward amount, Cowork verification. Ask Discord kickoff. Safe: build commits Dec25-30 daily, roast opt-in no profanity/harassment, mic consent no store voice default.
Credits docs: Rs100 free verified signup, never expire, 402 when exhausted, top up Indus. Rate limits dashboard.
Sarvam coding VS Code documented: Kilo Code extension built-in Sarvam provider.
Steps: key indus.sarvam.ai, install Kilo Code VS Code, /connect search Sarvam paste key or SARVAM_API_KEY env, /models pick sarvam/glm5.3-flash.
Config kilo.json {"model":"sarvam/glm5.3-flash"}
Generic OpenAI compatible untested Cline/Roo/Continue: base https://api.sarvam.ai/v2 Bearer key model glm5.3-flash or sarvam-105b. V1 legacy api-subscription-key 105b only.
Models: glm5.3-flash 1M tool yes cheap coding default Rs13.5/45 per1M in/out, sarvam-105b 128K tool yes Rs10/25, glm5.3 hard expensive, prism decision not coding, Cowork no API docs.
Rs100 credits burn fast agent loops, cap context use flash.
Product proof: code actually calls, separate modules, README table, demo timestamp. Core 105B+Saaras+Bulbul, Prism 4th judges, Token Factory coding/in-app distinct model.

## Friend audio Dec25 confirmed all 3
Roast levels/customize, cards collection, mascot character.
Design simple:
- Roast level: Soft, GenZ, Savage clean no bad words filter. User choose.
- Cards: finish lock in session earn card, rarity Common/Rare/Epic/Legendary by streak/time, collection page share card.
- Mascot: fixed character face sunglasses headphones, expressions idle/roast/lockin/celebrate, name LOCKY tentative confirm.
Keep features minimum enjoyable.

## Merged start: Sarvam setup + Ultimate AI Project skills
Sarvam working pattern: sarvamai SDK, .env SARVAM_API_KEY, sarvam-105b-conversations fast roast/plan reasoning off, sarvam-105b complex reasoning, Saaras STT, Bulbul TTS.
Skills loop: grill, glossary, ADR, state chart, ban slop, prototype, spec tickets, build small, verify proof, retro.
State: idle->voice/text->roast->plan->timer->check->done/card or delay/roast again.
Start prompt in chat Dec25.

## Everything product from transcript, uncertain marked
Clear: procrastination track, daily routine, study/task, roast broken promise, points done, name LOCK IN, friend good idea, 5 day hackathon, card per long session, card collection collect/share, basic points, roast types/customizability taste people, bad word filter, character proper face identity no randomness, mascot sunglasses headphones, mascot as character giving face to idea, features minimum enjoyable, talk idea improves.
Uncertain garbled: money/punishment/proof, ladies feature, card buy/money/open, songs/jokes girl, recording delete monthly, mood/walking, girls bad emotion. Do not build uncertain without Zain confirm exact.
- Cooked Bot character system: name Cooked Bot. Behaviour changes by user behaviour. Good/streak/done = nice supportive celebrate. Bad/delay/break promise = cooked mode roast strict disappointed. Mood states Nice, Neutral, Cooked, Legendary. Mascot expression/voice/roast/card rarity change with state.
- Performative Bot state: person keeping up / in between, not fully locked, not cooked. Bot calls out performative productivity, fake busy, aesthetic planning no action. Push real step.
States: Nice/Legendary good, Performative in-between keeping up, Cooked bad/delay.
- Locked In Bot state: really good, streak done focus. Bot hype celebrate legendary card.
Final states: Locked In Bot really good, Performative Bot in-between keeping up fake busy, Cooked Bot bad delay break promise. Nice tone inside Locked In.
- Swear filter toggle: user choose filter ON clean roast, OFF stronger GenZ slang still no hate/harassment/targeted abuse. Default ON.
- Female character mode: user choose male/female character. Female states: really good Girl Boss, in-between Performative Girlie, really bad Girlllll. Female mascot design, voice tone, cards. Same system points/roast/filter.
Male/default states: Locked In Bot, Performative Bot, Cooked Bot.
- Voice roasting Bulbul TTS required, roast slider intensity 0-100 / Soft GenZ Savage.
- State roast rule: Cooked/Girlllll bad roast strong, Performative medium callout, Locked In/Girl Boss no roast only hype praise.
- Pokemon style cards: character card art, HP/aura, type, rarity, attacks/moves Lock In Roast Focus, evolution state Cooked->Performative->Locked In, collection binder share. Original art not Pokemon IP copy.
- Shareability: share card image/link, roast clip, streak/aura result, evolution card, challenge friend lock in battle, WhatsApp/X/LinkedIn/Instagram share, public profile collection, tag Sarvam posts hackathon points. Privacy opt in, no voice share default.

## Visual evolution — UI + card art (for later, M4)
UI visual evolution depends on user behaviour. Same character identity, only expression, outfit, background and aura change per state. Card art uses the same evolution.

| State | Character look | Background | Aura |
|-------|---------------|------------|------|
| **Cooked Bot / Girlllll** (bad) | Messy burnt hoodie, tired face | Red/orange fire, smoke | Low aura |
| **Performative Bot / Performative Girlie** (in-between) | Stylish outfit, sunglasses + headphones, fake-busy props (coffee, planner) | Yellow/purple | Medium aura |
| **Locked In Bot / Girl Boss** (best) | Sharp suit, sunglasses, confident pose | Premium | Gold/green glow + particles, high aura |

- Same character identity throughout — expression, outfit, background, aura evolve with state.
- Card art uses the same evolution. Add to M4 polish (Dec 29-30) with cards/mascot LOCKY.

## Roast notifications (Zomato-style) — shipped with Part 4

Deterministic, client-side reminder engine in `frontend/src/lib/notifications.ts` — no LLM call, no Sarvam credits, no backend or push server. Look: Zomato order-status card — brand mark, bold italic title, body, tone chip, `LOCK IN NOW →` CTA, 8-second progress bar; plus optional native Browser Notification (icon `/notify-icon.svg`). Separate from the small share-confirmation `.toast`.

**Tone mapping (by character state)**

| State (male / female) | Tone | Behaviour | Example copy |
|---|---|---|---|
| Cooked Bot / Girlllll | **STRONG** | Roast, zero mercy | `Cooked Bot watching. RAG notes still closed? You've been "about to start" all day. Open it and lock in for 25. NOW.` |
| Performative Bot / Performative Girlie | **MEDIUM** | Call out fake-busy, push one real step | `Performative Bot watching. Lots of planning, zero opening. RAG notes — still untouched. Give me one real step, not a prettier to-do list.` |
| Locked In Bot / Girl Boss | **HYPE** | Praise/celebrate only, never roasts | `Locked In Bot watching. You've got aura to spare. Next up: RAG notes — 25 minutes and the streak gets even louder. Let's go!` |

**Auto triggers (while the tab is open)**

| Scenario | Rule | Dedupe key |
|---|---|---|
| Timer not started | 2 min after a task plan, timer never started | per plan |
| Procrastinating | task active, timer not running, 10 min since last activity | per plan + activity |
| Streak dying | local time ≥ 20:00, streak > 0, no session logged today | once per day |
| Task delayed | each tap that increases the Delayed stepper | per tap |

**Gates:** master auto toggle OFF → quiet hours → 10-min cooldown → 3-per-rolling-hour cap → send. Settings persist in `localStorage` `lockin_reminders_v1`; send history in `lockin_reminders_history_v1`. Auto sends record a timestamp and show countdown/quota dots; suppressed sends don't consume quota.

**Quiet hours:** ON by default **22:00 → 07:00** local; overnight windows supported; start = end treated as off (warning shown); editable with time pickers and toggleable. Status line shows "paused until 07:00" when active.

**Manual demos (Roasts tab):** 4 buttons (Procrastinating / Task delayed / Timer not started / Streak dying) always show the in-app toast, add a native notification if permission is granted, bypass quiet hours and don't use the cap. Opt-in button "Enable browser alerts" asks permission and turns auto ON; denied/unsupported browsers keep in-app toasts + auto reminders. Preview any tone with `?demo=cooked&tab=roasts`, `?demo=performative&tab=roasts`, `?demo=locked&tab=roasts` (add `&character=female` for Girlllll / Performative Girlie / Girl Boss). Demo states seed active task "RAG notes".

**Limits:** only runs while the tab is open (closed-tab reminders need a later service-worker push setup); Notification API needs opt-in and HTTPS/localhost; copy is template-based, not LLM-generated, so zero credits; browser support/permission UI varies by browser and OS.

**Tests:** `frontend/tests/notifications.test.mjs` — 19 Node tests: tone mapping, exact RAG example, strong/medium/hype by character, all scenario × tier × character copy complete, task-label cleanup, overnight/same-day/disabled/empty quiet hours, cooldown/cap/gate ordering, settings sanitization and storage fallbacks. `npm test` in `frontend/`.

## Part 4 — done (Dec 29-30): reminders + deploy prep + demo script

- Zomato-style roast reminders in React: browser notification opt-in, bottom toast with LOCK IN NOW CTA, manual demos, auto triggers (delayed, timer not started 2 min, idle 10 min, streak dying 8 PM), frequency cap 3/hour + 10-min gap, quiet hours 22:00-07:00 (overnight, toggleable). Runs while tab open — no push server.
- Deploy: Render backend (Python) + Vercel frontend (Vite). Env: `SARVAM_API_KEY`, `CORS_ORIGINS` (Vercel URL), optional `CORS_ORIGIN_REGEX` on Render; `VITE_API_URL` on Vercel. `frontend/vercel.json`. README has exact click steps + env cheat sheet.
- `DEMO_SCRIPT.md`: 60-second recording script with timestamps, exact words, expected screen, backup plan.
- Tests (latest HEAD): pytest 34, frontend `npm test` = 27 Node tests (23 notification + 4 language) + 63 Vitest unit tests, `npm run lint`/`npm run build`/`npm run test:e2e` pass per Part 5.

## Language fix (Dec 30) — 4 languages, Hyderabadi default + roast tiers

- **Toggle** in the Customize drawer (was TUNE YOUR BOT): **Hyderabadi (default) · Hinglish · हिंदी · English**; URL `?language=hyderabadi|hinglish|hindi|english`; unknown/missing values fall back to Hyderabadi. UI bubbles/defaults also localized (`frontend/src/lib/language.ts`).
- **Output language** (`backend/bot.py` + `backend/services/sarvam_llm.py`): roast/cheer, all 3 steps and `first_step_done` in selected language — Hyderabadi = Hyderabadi Hindi with local slang (`bhai, kaiku, hau, nakko, light le`) in Roman script only; Hinglish = Hindi+English mix in Roman script only; हिंदी = Devanagari (only acronyms like DBMS/SQL stay Latin); English = English. 105B prompt states language + script and retains slider-controlled intensity. Script guard rejects Devanagari or mixed-script words like `बhai` in Hyderabadi/Hinglish/English, and Latin-only text in हिंदी; retries once then mock fallback (honest `source`).
- **Swear filter → roast tiers**: legacy `swear_filter` ON = zero swears, not even mild ones (`damn, hell, crap, baigan, lanja, dhed, bakwaas`); OFF = mild Gen Z swears + Hyderabadi/Hinglish gaali-slang allowed (at most one mild word); strong/explicit profanity, slurs, hate and targeted abuse always banned. Part 5 replaced the frontend ON/OFF toggle with **roast tiers** sent as optional `roast_tier`: **Clean** (default, = ON), **Mild / Spicy** (= OFF rules), **Unfiltered** (mild profanity allowed); `roast_tier` wins over `swear_filter` when both are sent and legacy requests still work. Mock pools mirror both modes. Slider still controls roast level; tier/filter always wins.
- **Bulbul**: `hi-IN` for Hyderabadi/Hinglish/Hindi, `en-IN` for English (`bulbul_language_code`, response includes `language_code`); explicit `language_code` override kept. Speaker map by bot gender in `sarvam_tts.py`: male `sharp_funny`, female `supportive_tough_love`.
- **Saaras**: transcript preserved verbatim (never translated/rewritten) and shown in `🎙 Heard:`; output plan follows selected language while transcript stays as spoken.
- **Tests (latest HEAD)**: pytest 34 total (language/script guard/filter/tier/speaker map/CORS/flows); frontend `npm test` = 27 Node tests (23 notification + 4 language incl. default-Hyderabadi fallback + Bulbul locale) + 63 Vitest unit tests; Playwright E2E 9 tests (mocked API).
- **Real verified (105B + Bulbul, Hinglish/Hindi runs)**: Hinglish Cooked filter ON → clean Roman Hinglish (0 = `Cooked Bot`, source `sarvam-105b-conversations`); Hinglish Cooked filter OFF slider 90 → mild slang `bakwaas`; Hindi Girl Boss → Devanagari hype + steps + first step (`only DBMS/SQL Latin`, mixed-script blocked); Bulbul `hi-IN` WAVs (398 KB / 586 KB, valid RIFF) for Hinglish + Hindi. Browser UI verified real flows on mobile 390px: Cooked Bot real response, toggle हिंदी + Girl Boss real response, no overflow, 0 console errors. Screenshots: `docs/screenshots/mobile-hinglish-cooked-real.png`, `docs/screenshots/mobile-hindi-girlboss-real.png`. Hyderabadi (now the default) is covered by mock + unit tests (script guard, first-step translations, Bulbul `hi-IN`); no live Hyderabadi recording yet.
- Demo URL seeds (`?demo=...`) are English visual snapshots and select English; normal runs default to Hyderabadi.

## Leaderboard "Building" update — paste-ready (fill after deploy)

Progress: **Building** → change to **Shipped** after video + live link are in.

- **Registered email:** (your registered email)
- **Name:** Zain
- **Team name:** solo (or leave blank)
- **Discord username:** (your Discord handle)
- **GitHub public repo:** https://github.com/zain22972/lockin
- **Live link:** `https://<your-app>.vercel.app` (from Vercel after deploy)
- **Demo video:** `https://youtu.be/<unlisted-video-id>` (from DEMO_SCRIPT.md 60-sec recording)
- **Sarvam products used (check):** Sarvam 105B (`sarvam-105b-conversations`), Saaras STT (`saaras:v4`), Bulbul TTS (`bulbul:v4-flash`) — all three live in public code (`backend/services/sarvam_llm.py`, `sarvam_stt.py`, `sarvam_tts.py`). Add Token Factory if the form lists it separately and it counts the 105B API usage.
- **What is live (short description):**
  "LOCK IN — Stop larping. Lock in. Gen Z voice task agent: speak or type the task you keep delaying (Hyderabadi/Hinglish/Hindi/English) → Saaras transcribes → Sarvam 105B roasts the larping and returns 3 concrete steps + a first action → Bulbul speaks the roast/cheer aloud → focus timer with momentum, streak, state-evolving mascot LOCKY (Cooked / Performative / Locked In), collectible card packs + binder, Teach Back / Boss Fight check-ins, and Zomato-style roast reminders (browser opt-in, toast, 3/hr cap, quiet hours). React + Vite frontend, FastAPI backend, mock fallback, 133 automated tests (pytest + Node + Vitest + Playwright)."
- **Social posts (add via Add a social post form):** post 1 link + post 2 link (tag @SarvamAI @SarvamForDevs) — after posting.
- **Product feedback form:** submit once with registered email (10 pts).
- Final submission details: check Discord before Dec 30; submit early.
