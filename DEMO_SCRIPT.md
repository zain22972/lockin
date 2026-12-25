# LOCK IN — 60-second demo script

**Tagline:** Stop larping. Lock in.
**Live app:** `https://<your-app>.vercel.app` (fill after deploy — see README → Deploy)
**Repo:** https://github.com/zain22972/lockin

## Before you hit record (2 minutes)

- [ ] Backend awake: open `https://<name>.onrender.com/health` once (free tier cold start ~30–50 s).
- [ ] Open the live Vercel URL in Chrome (desktop window ~110% zoom, or phone mirrored — mobile layout is the primary design).
- [ ] Fresh state: clear site data or open an incognito window. Close other tabs/notifications.
- [ ] Language in the **Customize drawer** defaults to **Hyderabadi** (other options: **Hinglish**, **हिंदी**, **English**).
- [ ] Mic allowed for voice; speakers ON for Bulbul voice; browser width ≥ 560px or phone for the roast toast.
- [ ] Have a backup ready if Wi-Fi/API is slow: `?demo=cooked&character=male` and `?demo=locked&character=female&tab=roasts` show the same visual states offline (demo seeds are English snapshots); `USE_MOCK_SARVAM=true` runs everything without credits, and the language toggle + mock copy still work.

## The 60 seconds

| Time | You do | Say (voiceover / live) | What judges see |
|---|---|---|---|
| **0:00–0:05** | Start on the LOCK IN home screen (Lock In tab, Cooked Bot / male). | "It's 11 pm. You've been 'about to study' for three hours. This is LOCK IN — stop larping, lock in." | Bold LOCK IN header, burnt-hoodie Cooked Bot mascot, aura/streak pills. |
| **0:05–0:18** | Tap **Delayed** three times (or start at delayed=3). Tap the 🎙 mic button, say in Hinglish: *"Bro mujhe RAG embeddings study karna hai, main baar baar phone scroll kar raha hoon."* Tap ■ to stop. | "Just say the task you keep delaying — in Hinglish. Saaras transcribes it, Sarvam 105B roasts the larping and breaks it into three concrete steps with one first action." | Transcript line "🎙 Heard: … (saaras:v4)", **Cooked Bot · 0/100**, real roast bubble, 3-step checklist, **FIRST STEP — DO THIS RIGHT NOW**, source line "sarvam-105b-conversations". |
| **0:18–0:28** | Tap **▶ Play roast voice**. Let it speak ~5 s. | "And that's Bulbul reading the roast out loud — real voice, not captions." | Button → "🔊 Playing…", audio plays through speakers. |
| **0:28–0:40** | Tap **▶ START** on the timer (25:00 starts). Tap **⏸ PAUSE** for 1 s to show the warning, tap **▶ RESUME**, then tap **✓ DONE — CLAIM AURA**. On the pack modal tap **TAP TO OPEN PACK**. | "Start the 25-minute lock-in. Pause and it calls out the performative focus. Finish, claim aura, and open your session pack." | Pause warning: "Classic performative focus…"; timer runs; pack opens → **EPIC / LEGENDARY PULL** card with glow, HP, moves, earring-wearing Girl Boss art. |
| **0:40–0:50** | Close modal (ADD TO BINDER ✓). Switch character to **💅 Female bot**, tap **Done +5** and **Streak +3**; send the next task "finish DBMS assignment and revise" (or open `?demo=locked&character=female`). Optional: tap **हिंदी** before sending to show Devanagari Hindi. | "Same character identity, evolving with your behaviour — burnt hoodie when you're cooked, suit and gold-green aura when you're the Girl Boss. No roast here, only hype. And it speaks Hyderabadi, Hinglish, Hindi or English." | Mascot flips to **Girl Boss · 100/100** with gold/green rays, pure-hype bubble (no roast), clean steps; source line shows the selected language (`Hyderabadi (Roman)`, `Hinglish (Roman)` or `Hindi (Devanagari)`). |
| **0:50–1:00** | Open **🔔 Roasts** tab. Tap a **Send a demo roast** button (e.g. Procrastinating). Let the Zomato-style toast slide in over the screen. End on toast + URL. | "And it nags like Zomato — opt-in browser alerts, capped at three an hour, quiet hours at night. Built with Sarvam 105B, Saaras and Bulbul. Stop larping. Lock in." | Roasts tab: opt-in card, quiet hours 22:00–07:00 ACTIVE/NOW, 3/hr cap dots, roast toast with **LOCK IN NOW →** CTA and real browser notification. |

## Ending frame (last 2 s)

Show the toast/logo + live URL text overlay: `https://<your-app>.vercel.app` — "Stop larping. Lock in. Built with Sarvam 105B · Saaras · Bulbul."

## Recording settings

- Length: **60–65 s** (strict 60 s target), 1080p, 30 fps, browser zoom 110–125%, system audio ON for Bulbul voice.
- Record with OBS / Xbox Game Bar (Win+G) / QuickTime / phone screen record. Upload as **YouTube Unlisted** or Google Drive link (view access) and paste into the leaderboard form.
- Cut any dead air between clicking send and the response (keep a 1 s "thinking" pause so it feels live, not fake).

## Backup if the live API is slow on recording day

1. Keep the live run as take 1; if `/task` or `/voice-task` takes > 4 s, do a second take with `?demo=cooked&character=male` → timer/voice still live, or run backend with `USE_MOCK_SARVAM=true` (UI shows `mock` source honestly).
2. Never fake API output silently — if you use demo params, say "demo state" or keep the source line visible.
3. The live URL only needs `/health` awake; open it 1 minute before recording.

## Copy after posting (optional)

- X/LinkedIn: "Built LOCK IN for @SarvamAI's Year-End Hackathon — a Gen Z productivity bot that roasts your larping in Hinglish, breaks your task into 3 steps, reads it back in Bulbul's voice and nags you like Zomato. 105B + Saaras + Bulbul. Stop larping. Lock in. 🔒 [live link] #SarvamAI @SarvamForDevs"
