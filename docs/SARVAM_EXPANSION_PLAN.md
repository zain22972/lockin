# LOCK IN — Multi-Product "Build with Sarvam" Expansion Plan

> Hackathon scoring bonus: *"Every project needs at least one Sarvam AI product. Mix a few for more points."*
> LOCK IN now integrates **8 of 11** Sarvam AI products live + mock-ready (Sarvam 105B, Saaras, Bulbul, Document AI, Voice Agents, **Sarvam Prism**, **Mayura Translate**, and **Sarvam Dictate**) across **7 Indian languages** (Hyderabadi, Hinglish, Hindi, English, Kannada, Malayalam, and Telugu). Below is the live coverage matrix and the remaining Phase 2/3 roadmap.

---

## 1. Current Coverage Matrix (11 Sarvam AI Products)

| # | Sarvam AI Product | Status in LOCK IN | Model / Endpoint (`api-subscription-key`) | LOCK IN Feature |
|---|---|---|---|---|
| 1 | **Sarvam 105B** | ✅ Live + Mock | `sarvam-105b-conversations` | Gen Z roasts, 3-step breakdown, SSE Agentic Planner |
| 2 | **Saaras** | ✅ Live + Mock | `saaras:v4` (STT) | Voice task & voice planner transcription across Indic languages |
| 3 | **Bulbul** | ✅ Live + Mock | `bulbul:v4-flash` (`hi-IN`, `en-IN`, `kn-IN`, `ml-IN`, `te-IN`) | Persona-matched coach voice playback (Male & Female bots) |
| 4 | **Document AI** | ✅ Live + Local Extract | `sarvam-vision-v1` (`POST /doc-ai/v1/job/parse`) | Upload PDF/DOCX/MD/TXT/images → structured blocks → 1-click Lock In task |
| 5 | **Voice Agents (Samvaad)** | ✅ Blueprint + Session Skeleton | `AsyncSamvaadAgent` (`apps.sarvam.ai`) | Live accountability check-in call blueprint & session config |
| 6 | **Sarvam Prism** | ✅ Live + Mock | `sarvam-prism` (`POST /v2/systemone`, `POST /prism/judge`) | Calibrated probability grading for Teach Back, Excuse Detector & Card-Rarity boost |
| 7 | **Mayura / Sarvam Translate** | ✅ Live + Mock | `mayura:v1` (`POST /translate`, `POST /translate/batch`) | 1-click 7-language translation for Plans, Document AI notes & Co-op Squad nudges |
| 8 | **Dictate** | ✅ Live + Mock | `dictate-v1` (`POST /v2/dictate`, `POST /dictate/clean`) | Spoken lecture/kitchen brain-dump → filler-free Markdown notes & 1-click Lock In checklist |
| 9 | **Token Factory** | 🔜 Phase 2 | `POST /v2/chat/completions` (`DeepSeek`, `Qwen`, `Kimi`, `Gemma`, `GLM`) | Heavy-reasoning model router for **Boss Fight Revision** (coding/math/STEM) |
| 10 | **Content Studio** | 🔜 Phase 3 | Instant Voice Cloning (`voice_id`) & Dubbing API | Clone a friend/mentor's voice (with consent) to roast you + dubbed streak recap reels |
| 11 | **Cowork** | 🔜 Phase 3 | Sarvam Cowork Agents | Autonomous background study/work scheduler turning syllabi into daily Lock In packs |

---

## 2. Phase-by-Phase Implementation Plan

### Phase 1 — High Points / Fast Build (4–6 hours)

#### A. Sarvam Prism (`POST /v2/systemone`, model: `sarvam-prism`)
- **Why it wins points:** Zero generated text tokens (`₹4 / 1M input tokens, ₹0 output`), returns calibrated probabilities (`noul`, `choice`, `score`) in one atomic call.
- **Backend (`backend/services/sarvam_prism.py` + `POST /prism/judge`):**
  - Send `{ "task", "steps", "user_text", "mode": "teach_back" | "excuse" }` as `state` to `client.decisions.create(model="sarvam-prism", ...)`.
  - Ask 3 typed questions in a single request:
    1. `excuse_detected` (`type: "noul"`) — *"Is the user making a procrastination excuse or stalling?"*
    2. `mastery_score` (`type: "score"`, criteria `["copied/off-topic", "surface", "solid", "deep", "feynman-level"]`) — grades Teach Back explanations accurately across all 7 languages!
    3. `card_boost` (`type: "choice"`, criteria `{"standard": "...", "rare_boost": "...", "epic_boost": "..."}`) — boosts card drop odds when Teach Back mastery >= 0.85!
- **Frontend (`TeachBack.tsx` + `TranscriptPanel.tsx`):**
  - Show a live **Prism Confidence Meter** (`87% Mastery · +Epic Boost`) and replace English-only regex excuse detection with multilingual Prism probabilities.

#### B. Mayura / Sarvam Translate (`mayura:v1` & Document Translation)
- **Why it wins points:** Directly unlocks cross-language **Co-op Lock In Squad Rooms** across India (e.g., one friend in Bengaluru uses Kannada, another in Kochi uses Malayalam, another in Hyderabad uses Telugu/Hyderabadi).
- **Backend (`backend/services/sarvam_translate.py` + `POST /translate`):**
  - Translate active plans, prep checklists, Document AI markdown, and Co-op Squad nudges between `en-IN`, `hi-IN`, `kn-IN`, `ml-IN`, and `te-IN` using `mayura:v1` (`source_language_code="auto"`).
  - Add `"Translate this PDF"` toggle in **Sarvam Labs → Document AI** mapped to Sarvam's Document Translation API (`https://docs.sarvam.ai/api/api-guides-tutorials/document-ai/how-to/translate`).
- **Frontend (`CoopRoomPanel.tsx` + `App.tsx`):**
  - Auto-translate incoming Squad nudges into the viewer's chosen language with a subtle `"Translated via Mayura"` pill.

---

### Phase 2 — Standout Technical Depth (6–8 hours)

#### C. Sarvam Dictate (Long-Form Brain Dump → Study Plan)
- **Use case:** Students talk for 2–5 minutes summarizing a lecture, messy project idea, or kitchen inventory.
- **Backend (`backend/services/sarvam_dictate.py` + `POST /dictate/clean`):**
  - Calls Sarvam Dictate with `style.rules` to strip filler words (`uh`, `like`, `matlab`) and output crisp Markdown bullet notes.
- **Frontend (`AgenticPlanner.tsx` — "📝 Dictate Notes" mode):**
  - One click sends the cleaned dictation straight into the **Lock In Checklist** + **Teach Back** question generator.

#### D. Token Factory Model Router (`POST /v2/chat/completions`)
- **Use case:** Keep `sarvam-105b-conversations` for snappy, culturally grounded Gen Z roasts & plans, and route deep STEM/coding **Boss Fight Revision** questions to open-weight reasoning models (`DeepSeek` / `Qwen` / `Kimi`) via `client.chat.completions_v2(...)` using the exact same `SARVAM_API_KEY`.
- **Frontend (`BossFight.tsx` + `BotDrawer.tsx`):**
  - Add a **"Boss Fight Model"** selector (`Sarvam 105B` · `DeepSeek` · `Qwen` · `Kimi`) showing live model routing in the Boss Fight modal.

---

### Phase 3 — Viral Demo & Judge-Wow Polish (8–12 hours)

#### E. Content Studio (Instant Voice Cloning & Dubbing)
- **Use case 1 — Custom Accountability Voices:** Upload a 10-second consented clip of your roommate/mentor → save `voice_id` via Sarvam Instant Voice Cloning API → Bulbul speaks roasts in *their* voice.
- **Use case 2 — Viral Streak Recap Clips:** Generate a 15-second dubbed highlight card (`"7-day streak · 14 cards pulled"`) in Kannada, Malayalam, Telugu, Hindi, or English for instant WhatsApp/Reels sharing.

#### F. Cowork (Autonomous Daily Study & Work Agents)
- **Use case:** Upload a semester syllabus or work OKR doc in Document AI → a **Cowork** agent automatically splits it into a 7-day sequence of 25-minute Lock In quests, pushes daily pre-flight checklists, and writes a weekly Aura & Mastery recap.

---

## 3. Recommended Execution Order for Hackathon Submission
1. **Done today:** 7-language support (`hyderabadi`, `hinglish`, `hindi`, `english`, `kannada`, `malayalam`, `telugu`), full on-brand Landing Page, Live SSE Agentic Planner, Local + Live Document AI, BYOK Sarvam Key support, 30-Card Binder, and Co-op Squad Rooms.
2. **Next sprint (highest ROI):** Ship **Sarvam Prism** (Teach Back + Excuse Judge) + **Mayura Translate** (Multilingual Co-op Squad & Plan Translate) → brings LOCK IN to **7 / 11 Sarvam AI products live**!
3. **Final polish sprint:** Add **Token Factory** model picker inside Boss Fight + **Dictate** brain-dump tab → **9 / 11 Sarvam AI products live**!
