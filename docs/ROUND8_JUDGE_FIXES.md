# Round 8 — Judge-risk fixes (P0/P1)

No new product features: this round only fixes the risks a judge would poke at, and adds proof.

## P0

| Risk | Fix |
| --- | --- |
| Squad room lost when the server restarts / Vercel cold-starts | Rooms are persisted in SQLite (`backend/services/coop_store.py`, TTL 6 h, `/tmp` on Vercel). On reload the app reconnects to the saved room; if the server no longer has it the lobby shows a friendly "create a new room" notice instead of a dead room. |
| Focus timer disappeared when leaving the Lock In tab | The timer state machine now lives in the App (`TimerState` + `localStorage lockin_timer_v1`). A sticky mini timer shows on every tab with pause/resume, and a run that ended while the tab was closed restores as completed without double rewards. |
| "Live" claims that were really mock data | Backend `GET /status` returns `mock`, `live` or `byok`. `ModeBadge` in the top bar and `SourceBadge` next to every Sarvam output (roast/plan, Teach Back, Document AI, Agent, Dictate, voice) show MOCK / LIVE / REAL / BROWSER honestly. If any part of a chain is mock, the chain is labelled MOCK. |

## P1

| Risk | Fix |
| --- | --- |
| Card dropped before proof | Boss Fight shows the recall verdict (score, hit/missed terms) first; the card is claimed with an explicit second tap. |
| Aura changes invisible | Stats has an "Aura & momentum ledger" with per-event rows, persisted in `lockin_ledger_v1`; the aura pill flashes on gains. |
| Guided tour is passive | "Watch a 30-sec demo" opt-in runs a real task through the app. |
| No shareable challenge | `/?challenge=…&from=…&tab=lockin` renders a challenge banner + accept, OG/Twitter meta + 1200×630 `og-image.png`, and a "Challenge a friend" copy-link button on every plan. |
| Language switch left English text | Switching language translates the roast, prep items and steps already on screen through Mayura (no re-plan). Gendered salutations per character, TTS pronounces RAG / DBMS / API / SQL / LLM correctly, female roasts use female address terms (Bestie, behen, ಗೆಳತಿ…). |
| Raw JSON / HTML error text in banners | `friendlyErrorText()` parses FastAPI `detail`, strips HTML, falls back to plain-English status messages; toasts are queued so they never overwrite each other. |
| Phones without the Notification API | Fallback alerts: vibration, Web Audio chime, flashing title with unread count, and iOS "Add to Home Screen" (iOS 16.4+) / Android install steps. |

## Mobile layout

Sticky top bar (Guide / Customize always reachable), one-line scrollable tab rail, mini timer docked under the top bar, tab rail offset measured with `ResizeObserver`. No horizontal overflow at 360×740, 390×844 and 1440×900.

## Proof

- Backend: 54 pytest passed (incl. SQLite cold-start persistence, friendly 404, `/status` mock+byok, female roast).
- Frontend: 86 vitest passed; `tsc` clean; eslint 0 errors.
- Playwright: 26 E2E passed (12 new judge-risk specs) against a mocked backend, run twice.
- Screenshots: `docs/screenshots/{360x740,390x844,1440x900}-*.png`.

![360 mobile](screenshots/360x740-03-mini-timer-cards.png)
![Desktop boss verdict](screenshots/1440x900-04-boss-verdict.png)
