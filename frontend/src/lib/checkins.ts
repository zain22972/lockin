/**
 * Check-in scheduler (pure): interval "Have you started?" prompts, unchecked checklist
 * nudges and Teach Back prompts. Foreground only; the App owns the timers.
 */
import { CHECKIN_CONFIG } from "./config";
import type { Language } from "./language";

export interface CheckinState {
  lastPromptAt: number | null;
  /** Set while a "Have you started?" prompt is waiting for an answer. */
  pendingSince: number | null;
  lastAnsweredAt: number | null;
  lastChecklistNudgeAt: number | null;
  lastTeachBackPromptAt: number | null;
}

export function createCheckinState(): CheckinState {
  return {
    lastPromptAt: null,
    pendingSince: null,
    lastAnsweredAt: null,
    lastChecklistNudgeAt: null,
    lastTeachBackPromptAt: null,
  };
}

export interface CheckinDueInput {
  state: CheckinState;
  now: number;
  planAt: number;
  intervalMinutes: number;
  hasPlan: boolean;
  hasUnchecked: boolean;
  running: boolean;
}

/** "Have you started?" is due once per interval while a plan has unchecked steps. */
export function checkinDue({ state, now, planAt, intervalMinutes, hasPlan, hasUnchecked, running }: CheckinDueInput): boolean {
  if (!hasPlan || !hasUnchecked || running) return false;
  if (state.pendingSince !== null) return false; // one open prompt at a time
  const intervalMs = Math.max(1, intervalMinutes) * 60 * 1000;
  const anchor = Math.max(planAt, state.lastPromptAt ?? 0, state.lastAnsweredAt ?? 0);
  return now - anchor >= intervalMs;
}

export function markCheckinPrompt(state: CheckinState, now: number): CheckinState {
  return { ...state, lastPromptAt: now, pendingSince: now };
}

export function markCheckinAnswered(state: CheckinState, now: number): CheckinState {
  return { ...state, pendingSince: null, lastAnsweredAt: now };
}

export function clearPendingCheckin(state: CheckinState): CheckinState {
  return state.pendingSince === null ? state : { ...state, pendingSince: null };
}

/** Unchecked checklist nudges repeat on the checklist cadence. */
export function checklistNudgeDue(
  state: CheckinState,
  now: number,
  planAt: number,
  hasUnchecked: boolean,
): boolean {
  if (!hasUnchecked || planAt <= 0) return false;
  const anchor = Math.max(planAt, state.lastChecklistNudgeAt ?? 0);
  return now - anchor >= CHECKIN_CONFIG.checklistNudgeMs;
}

export function markChecklistNudge(state: CheckinState, now: number): CheckinState {
  return { ...state, lastChecklistNudgeAt: now };
}

/** Teach Back prompt fires shortly after all steps are checked or the timer completes. */
export function teachBackDue(
  state: CheckinState,
  now: number,
  readyAt: number | null,
  alreadyPassed: boolean,
): boolean {
  if (readyAt === null || alreadyPassed) return false;
  const anchor = Math.max(readyAt, state.lastTeachBackPromptAt ?? 0);
  return now - anchor >= CHECKIN_CONFIG.teachBackPromptDelayMs;
}

export function markTeachBackPrompt(state: CheckinState, now: number): CheckinState {
  return { ...state, lastTeachBackPromptAt: now };
}

/* ------------------------------ localized copy ---------------------------- */

export interface CheckinCopy {
  checkin: { title: string; body: string; yes: string; no: string };
  teachBack: { title: string; body: string; placeholder: string; submit: string };
  checklistNudge: { title: string; body: string };
}

const COPY: Record<Language, CheckinCopy> = {
  hyderabadi: {
    checkin: {
      title: "Have you started?",
      body: "“Bas abhi shuru karta hoon” ka time khatam. Start dabaya kya? Sach bata.",
      yes: "Hau, started!",
      no: "Nakko, abhi tak nahi",
    },
    teachBack: {
      title: "Teach Back — prove you actually got it",
      body: "Apne words mein samjha de kya seekha. 2-3 line kaafi hai.",
      placeholder: "Explain it like you're teaching a friend…",
      submit: "Check my explanation",
    },
    checklistNudge: {
      title: "Checklist abhi bhi pending hai",
      body: "Ek step tick kar — chhota sa bhi chalega. Momentum tootne nakko de.",
    },
  },
  hinglish: {
    checkin: {
      title: "Have you started?",
      body: "“Bas abhi shuru karta hoon” ka time khatam. Start dabaya kya? Sach bata.",
      yes: "Haan, started!",
      no: "Nahi, abhi tak nahi",
    },
    teachBack: {
      title: "Teach Back — prove you actually got it",
      body: "Apne words mein samjhao kya seekha. 2-3 line kaafi hai.",
      placeholder: "Explain it like you're teaching a friend…",
      submit: "Check my explanation",
    },
    checklistNudge: {
      title: "Checklist abhi bhi pending hai",
      body: "Ek step tick kar — chhota sa bhi chalega. Momentum tootne mat de.",
    },
  },
  hindi: {
    checkin: {
      title: "Have you started?",
      body: "“बस अभी शुरू करता हूँ” का समय खत्म। START दबाया क्या? सच बता।",
      yes: "हाँ, शुरू कर दिया!",
      no: "नहीं, अभी तक नहीं",
    },
    teachBack: {
      title: "Teach Back — साबित कर कि तूने सच में समझा",
      body: "अपने शब्दों में बता कि क्या सीखा। 2-3 लाइन काफी है।",
      placeholder: "दोस्त को समझाते हुए लिख…",
      submit: "मेरी व्याख्या जाँचो",
    },
    checklistNudge: {
      title: "चेकलिस्ट अभी भी बाकी है",
      body: "एक स्टेप टिक कर — छोटा भी चलेगा। मोमेंटम टूटने मत दे।",
    },
  },
  english: {
    checkin: {
      title: "Have you started?",
      body: "“About to start” time is up. Did you actually hit START? Be honest.",
      yes: "Yes, locked in!",
      no: "Not yet",
    },
    teachBack: {
      title: "Teach Back — prove you actually got it",
      body: "Explain what you learned in your own words. 2–3 lines is enough.",
      placeholder: "Explain it like you're teaching a friend…",
      submit: "Check my explanation",
    },
    checklistNudge: {
      title: "Checklist still pending",
      body: "Tick one step — a small one counts. Don't break momentum.",
    },
  },
  kannada: {
    checkin: {
      title: "Have you started?",
      body: "“ಈಗ ಶುರು ಮಾಡ್ತೀನಿ” ಅನ್ನೋ ಟೈಮ್ ಮುಗೀತು. ನಿಜವಾಗ್ಲೂ START ಒತ್ತಿದ್ಯಾ? ನಿಜ ಹೇಳು.",
      yes: "ಹೌದು, ಲಾಕ್ಡ್ ಇನ್!",
      no: "ಇನ್ನೂ ಇಲ್ಲ",
    },
    teachBack: {
      title: "Teach Back — ನಿಜವಾಗ್ಲೂ ಅರ್ಥವಾಗಿದೆ ಎಂದು ತೋರಿಸು",
      body: "ನೀನು ಕಲಿತಿದ್ದನ್ನು ನಿನ್ನ ಸ್ವಂತ ಮಾತುಗಳಲ್ಲಿ 2–3 ಸಾಲಿನಲ್ಲಿ ಬರೆಯಿರಿ.",
      placeholder: "ಗೆಳೆಯನಿಗೆ ವಿವರಿಸುವಂತೆ ಬರೆಯಿರಿ…",
      submit: "ನನ್ನ ವಿವರಣೆ ಚೆಕ್ ಮಾಡಿ",
    },
    checklistNudge: {
      title: "ಚೆಕ್‌ಲಿಸ್ಟ್ ಇನ್ನೂ ಬಾಕಿ ಇದೆ",
      body: "ಒಂದು ಸ್ಟೆಪ್ ಟಿಕ್ ಮಾಡು — ಚಿಕ್ಕದಾದರೂ ಸರಿ, ಮೊಮೆಂಟಮ್ ಮುರಿಯಬೇಡ.",
    },
  },
  malayalam: {
    checkin: {
      title: "Have you started?",
      body: "“ഇപ്പോൾ തുടങ്ങാം” എന്ന സമയം കഴിഞ്ഞു. ശരിക്കും START അമർത്തിയോ? സത്യം പറയൂ.",
      yes: "അതെ, ലോക്ക്ഡ് ഇൻ!",
      no: "ഇതുവരെ ഇല്ല",
    },
    teachBack: {
      title: "Teach Back — ശരിക്കും മനസ്സിലായെന്ന് തെളിയിക്കൂ",
      body: "പഠിച്ച കാര്യം നിങ്ങളുടെ സ്വന്തം വാക്കുകളിൽ 2–3 വരിയിൽ എഴുതൂ.",
      placeholder: "ഒരു സുഹൃത്തിന് പറഞ്ഞു കൊടുക്കുന്നതുപോലെ എഴുതൂ…",
      submit: "എന്റെ വിശദീകരണം പരിശോധിക്കൂ",
    },
    checklistNudge: {
      title: "ചെക്ക്‌ലിസ്റ്റ് ഇപ്പോഴും ബാക്കിയുണ്ട്",
      body: "ഒരു സ്റ്റെപ്പ് ടിക്ക് ചെയ്യൂ — ചെറുതാണെങ്കിലും മൊമെന്റം വിടരുത്.",
    },
  },
  telugu: {
    checkin: {
      title: "Have you started?",
      body: "“ఇప్పుడే స్టార్ట్ చేస్తా” అనే టైమ్ అయిపోయింది. నిజంగా START నొక్కావా? నిజం చెప్పు.",
      yes: "అవును, లాక్డ్ ఇన్!",
      no: "ఇంకా లేదు",
    },
    teachBack: {
      title: "Teach Back — నిజంగా అర్థమైందని నిరూపించు",
      body: "నువ్వు నేర్చుకున్నదాన్ని నీ స్వంత మాటల్లో 2–3 లైన్లలో రాయి.",
      placeholder: "ఫ్రెండ్‌కి వివరించినట్టు రాయి…",
      submit: "నా వివరణ చెక్ చేయి",
    },
    checklistNudge: {
      title: "చెక్‌లిస్ట్ ఇంకా పెండింగ్‌లో ఉంది",
      body: "ఒక స్టెప్ టిక్ చేయి — చిన్నదైనా పర్లేదు, మొమెంటం పోనివ్వకు.",
    },
  },
};

export function checkinCopy(language: Language): CheckinCopy {
  return COPY[language] ?? COPY.english;
}

/**
 * Local Teach Back heuristic: the explanation must have a few real words and
 * connect to the task/steps. No LLM round-trip, works offline and in mock mode.
 */
export function gradeTeachBack(explanation: string, task: string, steps: readonly string[]): { pass: boolean; reason: string } {
  const words = explanation.trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
  if (words.length < 6) return { pass: false, reason: "Too short — add one more sentence in your own words." };
  const stop = new Set([
    "the", "and", "for", "with", "that", "this", "have", "from", "your", "you", "are", "was", "were", "will", "what",
    "when", "then", "than", "into", "about", "just", "like", "they", "them", "there", "their", "been", "being", "is",
    "it", "to", "of", "in", "on", "a", "an", "or", "as", "at", "by", "be", "do", "so", "if", "me", "my", "we", "i",
  ]);
  const tokens = (text: string) =>
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !stop.has(w));
  const source = new Set([...tokens(task), ...steps.flatMap((s) => tokens(s))]);
  const hits = new Set(tokens(explanation).filter((w) => source.has(w)));
  if (source.size > 0 && hits.size === 0) {
    return { pass: false, reason: "Connect it to the task — mention at least one key idea from the steps." };
  }
  return { pass: true, reason: "Teach Back passed — you actually understood it." };
}
