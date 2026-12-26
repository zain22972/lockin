/**
 * LOCK IN roast reminders — pure rules + tiny browser adapters.
 *
 * Zomato-style nudges, generated from deterministic templates (no LLM credits):
 *   bad  (Cooked Bot / Girlllll)            -> STRONG roast
 *   mid  (Performative Bot / Girlie)        -> MEDIUM callout
 *   good (Locked In Bot / Girl Boss)        -> HYPE only
 *
 * Copy follows the selected language: hyderabadi (default) | hinglish | hindi | english.
 * This file has no runtime imports so `node --test` can load the .ts directly.
 */

export type Tier = "good" | "mid" | "bad";
export type Character = "male" | "female";
export type Tone = "strong" | "medium" | "hype";
export type ReminderScenario = "procrastinating" | "task_delayed" | "timer_not_started" | "streak_dying";
export type NotificationSupport = "granted" | "denied" | "default" | "unsupported";
export type Language = "hyderabadi" | "hinglish" | "hindi" | "english" | "kannada" | "malayalam" | "telugu";
export const DEFAULT_LANGUAGE: Language = "hyderabadi";

export interface ReminderSettings {
  autoEnabled: boolean;
  quietEnabled: boolean;
  quietStart: string; // HH:MM, 24-hour local time
  quietEnd: string; // HH:MM, 24-hour local time
}

export interface Reminder {
  scenario: ReminderScenario;
  tier: Tier;
  character: Character;
  stateLabel: string;
  tone: Tone;
  language: Language;
  title: string;
  body: string;
  taskLabel: string;
}

export interface ReminderInput {
  scenario: ReminderScenario;
  tier: Tier;
  character: Character;
  task?: string | null;
  streak?: number;
  language?: Language;
}

export const REMINDER_SETTINGS_KEY = "lockin_reminders_v1";
export const REMINDER_HISTORY_KEY = "lockin_reminders_history_v1";

export const DEFAULT_SETTINGS: ReminderSettings = {
  autoEnabled: false,
  quietEnabled: true,
  quietStart: "22:00",
  quietEnd: "07:00",
};

/** Frequency cap for AUTOMATIC reminders. Manual demos never consume quota. */
export const FREQUENCY_CAP = {
  maxPerWindow: 3,
  windowMs: 60 * 60 * 1000,
  minGapMs: 10 * 60 * 1000,
} as const;

/** When the background tick fires while this tab is open. */
export const AUTO_RULES = {
  timerNotStartedMs: 2 * 60 * 1000,
  procrastinatingIdleMs: 10 * 60 * 1000,
  streakDyingHour: 20, // 8 PM local time
  checkIntervalMs: 15 * 1000,
} as const;

export const REMINDER_SCENARIOS: ReadonlyArray<{
  id: ReminderScenario;
  emoji: string;
  label: string;
  hint: string;
}> = [
  { id: "procrastinating", emoji: "🫠", label: "Procrastinating", hint: "all talk, no start" },
  { id: "task_delayed", emoji: "⏳", label: "Task delayed", hint: "pushed it. again." },
  { id: "timer_not_started", emoji: "⏱️", label: "Timer not started", hint: "25:00, untouched" },
  { id: "streak_dying", emoji: "🔥", label: "Streak dying", hint: "flame needs fuel" },
];

const MALE_STATES: Record<Tier, string> = {
  good: "Locked In Bot",
  mid: "Performative Bot",
  bad: "Cooked Bot",
};

const FEMALE_STATES: Record<Tier, string> = {
  good: "Girl Boss",
  mid: "Performative Girlie",
  bad: "Girlllll",
};

export function toneForTier(tier: Tier): Tone {
  return tier === "bad" ? "strong" : tier === "mid" ? "medium" : "hype";
}

export function stateLabelFor(tier: Tier, character: Character): string {
  return (character === "female" ? FEMALE_STATES : MALE_STATES)[tier];
}

function capFirst(text: string): string {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

/**
 * Turn a raw task sentence into a short noun phrase for the notification:
 * "Bro I need study RAG, I keep scrolling" -> "RAG notes".
 */
export function taskLabel(task?: string | null): string {
  const raw = (task ?? "").replace(/\s+/g, " ").trim();
  if (!raw) return "That task";

  let first = raw.split(/[,.;\n!?]/)[0].trim();
  first = first.replace(/^(?:bro|yaar|dude|girl)[,\s]+/i, "");
  first = first.replace(
    /^(?:i\s+(?:really\s+)?(?:need|want|have|gotta|should)\s+(?:to\s+)?|i\s+(?:gotta|should)\s+|need\s+to\s+|gotta\s+|please\s+)/i,
    "",
  );
  if (/^study\s+/i.test(first)) {
    const topic = first.replace(/^study\s+/i, "").trim();
    first = /^[\w-]+$/.test(topic) ? `${topic} notes` : topic;
  }
  if (!first) return "That task";
  return first.length > 56 ? `${first.slice(0, 55).trimEnd()}…` : first;
}

/** Title suffix per language: "Cooked Bot watching." / "Cooked Bot dekh raha hai." */
const TITLE_SUFFIX: Record<Language, string> = {
  english: "watching.",
  hinglish: "watching.",
  hyderabadi: "dekh raha hai.",
  hindi: "देख रहा है।",
  kannada: "ನೋಡ್ತಿದ್ದಾನೆ.",
  malayalam: "നോക്കുന്നുണ്ട്.",
  telugu: "చూస్తున్నాడు.",
};

interface BodyCtx {
  taskStart: string;
  task: string;
  streakStart: string;
}

function streakPhrase(streak: number, language: Language): string {
  if (language === "hindi") return streak > 0 ? `${streak}-दिन का स्ट्रीक` : "तेरा स्ट्रीक";
  if (language === "kannada") return streak > 0 ? `${streak}-ದಿನದ ಸ್ಟ್ರೀಕ್` : "ನಿನ್ನ ಸ್ಟ್ರೀಕ್";
  if (language === "malayalam") return streak > 0 ? `${streak}-ദിവസത്തെ സ്ട്രീക്ക്` : "നിന്റെ സ്ട്രീക്ക്";
  if (language === "telugu") return streak > 0 ? `${streak}-రోజుల స్ట్రీక్` : "నీ స్ట్రీక్";
  return streak > 0 ? `${streak}-day streak is` : "Your streak is";
}

/** Bodies per language. Mild flavour only — no slurs, hate or targeted abuse anywhere. */
const BODIES: Record<Language, Record<Tier, Record<ReminderScenario, (c: BodyCtx) => string>>> = {
  english: {
    bad: {
      procrastinating: ({ taskStart }) =>
        `${taskStart} still closed? You've been "about to start" all day. Open it and lock in for 25. NOW.`,
      task_delayed: ({ taskStart }) => `${taskStart} delayed. Again. That's not "later", that's larping. 25 minutes. Start now.`,
      timer_not_started: ({ task }) => `Timer's still at 25:00 and ${task} isn't going to do itself. Hit START. No excuses.`,
      streak_dying: ({ streakStart }) => `${streakStart} on life support. One 25-min session before midnight. Don't let it flatline.`,
    },
    mid: {
      procrastinating: ({ taskStart }) =>
        `Lots of planning, zero opening. ${taskStart} — still untouched. Give me one real step, not a prettier to-do list.`,
      task_delayed: ({ taskStart }) => `Delayed again? The aesthetic is immaculate, the progress isn't. ${taskStart}, 25 minutes. Go.`,
      timer_not_started: ({ taskStart }) =>
        `Timer not started. You've got the vibe, the plan, and zero minutes logged. ${taskStart} won't finish itself — press START.`,
      streak_dying: ({ streakStart }) => `${streakStart} fading while you curate your next move. One 25-min session. Keep it.`,
    },
    good: {
      procrastinating: ({ task }) => `You've got aura to spare. Next up: ${task} — 25 minutes and the streak gets even louder. Let's go!`,
      task_delayed: ({ taskStart }) =>
        `Even legends take a beat. ${taskStart} can still happen today — one 25-min rep, aura included. You've got this!`,
      timer_not_started: ({ taskStart }) => `Timer's waiting, champ. ${taskStart}, 25 minutes, one more aura haul. You've got this!`,
      streak_dying: ({ streakStart }) => `${streakStart} looking legendary. One 25-min session today keeps the flame alive. Let's go!`,
    },
  },
  hinglish: {
    bad: {
      procrastinating: ({ taskStart }) =>
        `${taskStart} abhi bhi band hai? Poore din "bas start karne wala tha". Khol aur 25 minute lock in kar. Abhi.`,
      task_delayed: ({ taskStart }) => `${taskStart} delay hua. Phir se. Ye "baad mein" nahi, larping hai. 25 minute. Abhi start kar.`,
      timer_not_started: ({ task }) => `Timer abhi bhi 25:00 pe hai aur ${task} khud nahi hone wala. START maar. Bahane nahi.`,
      streak_dying: ({ streakStart }) => `${streakStart} ventilator pe hai. Midnight se pehle ek 25-minute session. Marne mat de.`,
    },
    mid: {
      procrastinating: ({ taskStart }) =>
        `Planning bahut ho gayi, kholna zero. ${taskStart} — abhi bhi untouched. Ek real step de, sundar to-do list nahi.`,
      task_delayed: ({ taskStart }) => `Phir delay? Aesthetic immaculate hai, progress nahi. ${taskStart}, 25 minute. Chal.`,
      timer_not_started: ({ taskStart }) =>
        `Timer start nahi hua. Vibe hai, plan hai, minutes zero. ${taskStart} khud finish nahi hoga — START maar.`,
      streak_dying: ({ streakStart }) => `${streakStart} fade ho raha hai. Ek 25-minute session. Rakh le.`,
    },
    good: {
      procrastinating: ({ task }) => `Aura spare hai. Next: ${task} — 25 minute aur streak aur loud hoga. Let's go!`,
      task_delayed: ({ taskStart }) =>
        `Legends bhi break lete hain. ${taskStart} aaj bhi ho sakta hai — ek 25-minute rep, aura included. You've got this!`,
      timer_not_started: ({ taskStart }) => `Timer wait kar raha hai, champ. ${taskStart}, 25 minute, ek aur aura haul. You've got this!`,
      streak_dying: ({ streakStart }) => `${streakStart} legendary hai. Aaj ek 25-minute session se flame zinda rahega. Let's go!`,
    },
  },
  hyderabadi: {
    bad: {
      procrastinating: ({ taskStart }) =>
        `${taskStart} abhi bhi band hai? Poora din "bas abhi start karta hoon" bolte gaya. Khol aur 25 minute lock in kar. Abhi.`,
      task_delayed: ({ taskStart }) => `${taskStart} delay kar diya. Phir se. Ye "baad mein" nahi, larping hai. 25 minute. Abhi start kar.`,
      timer_not_started: ({ task }) => `Timer abhi bhi 25:00 pe hai aur ${task} khud nahi hone wala. START dabaa. Bahane nakko.`,
      streak_dying: ({ streakStart }) => `${streakStart} ventilator pe hai. Midnight se pehle ek 25-minute session. Marne nakko de.`,
    },
    mid: {
      procrastinating: ({ taskStart }) =>
        `Planning mast hai, kholna zero. ${taskStart} — abhi bhi touch nahi kiya. Ek real step de, sundar to-do list nahi.`,
      task_delayed: ({ taskStart }) => `Phir delay? Aesthetic immaculate hai, progress nahi. ${taskStart}, 25 minute. Chal.`,
      timer_not_started: ({ taskStart }) =>
        `Timer start nahi hua. Vibe hai, plan hai, minutes zero. ${taskStart} khud finish nahi hoga — START dabaa.`,
      streak_dying: ({ streakStart }) => `${streakStart} fade ho raha hai, tu next move curate kar raha hai. Ek 25-minute session. Rakh le.`,
    },
    good: {
      procrastinating: ({ task }) => `Aura full hai tere paas. Next: ${task} — 25 minute aur streak aur loud hoga. Hau, chal!`,
      task_delayed: ({ taskStart }) =>
        `Legends bhi break lete hain. ${taskStart} aaj bhi ho sakta hai — ek 25-minute rep, aura included. Tu kar lega!`,
      timer_not_started: ({ taskStart }) => `Timer wait kar raha hai, champ. ${taskStart}, 25 minute, ek aur aura haul. Tu kar lega!`,
      streak_dying: ({ streakStart }) => `${streakStart} legendary lag raha hai. Aaj ek 25-minute session se flame zinda rahega. Hau chal!`,
    },
  },
  hindi: {
    bad: {
      procrastinating: ({ taskStart }) =>
        `${taskStart} अभी भी बंद है? पूरा दिन "बस अभी शुरू करता हूँ" बोलते निकल गया। खोल और 25 मिनट लॉक इन कर। अभी।`,
      task_delayed: ({ taskStart }) => `${taskStart} टल गया। फिर से। ये "बाद में" नहीं, लार्पिंग है। 25 मिनट। अभी शुरू कर।`,
      timer_not_started: ({ task }) => `टाइमर अभी भी 25:00 पर है और ${task} खुद नहीं होने वाला। START दबा। बहाने नहीं।`,
      streak_dying: ({ streakStart }) => `${streakStart} वेंटिलेटर पर है। आधी रात से पहले एक 25 मिनट का सेशन। मरने मत दे।`,
    },
    mid: {
      procrastinating: ({ taskStart }) =>
        `प्लानिंग बहुत हो गई, खोलना ज़ीरो। ${taskStart} — अब भी अछूता। एक असली कदम दे, सुंदर टू-डू लिस्ट नहीं।`,
      task_delayed: ({ taskStart }) => `फिर टाला? एस्थेटिक इमैक्युलेट, प्रोग्रेस ज़ीरो। ${taskStart}, 25 मिनट। चल।`,
      timer_not_started: ({ taskStart }) =>
        `टाइमर स्टार्ट नहीं हुआ। वाइब है, प्लान है, मिनट ज़ीरो। ${taskStart} खुद फिनिश नहीं होगा — START दबा।`,
      streak_dying: ({ streakStart }) => `${streakStart} धुंधला रहा है। एक 25 मिनट का सेशन। रख ले।`,
    },
    good: {
      procrastinating: ({ task }) => `ऑरा तेरे पास भरपूर है। आगे: ${task} — 25 मिनट और स्ट्रीक और ऊँची होगी। चलो!`,
      task_delayed: ({ taskStart }) =>
        `लीजेंड्स भी ब्रेक लेते हैं। ${taskStart} आज भी हो सकता है — एक 25 मिनट का रेप, ऑरा समेत। तू कर लेगा!`,
      timer_not_started: ({ taskStart }) => `टाइमर इंतज़ार कर रहा है, चैंप। ${taskStart}, 25 मिनट, एक और ऑरा हाल। तू कर लेगा!`,
      streak_dying: ({ streakStart }) => `${streakStart} लेजेंडरी लग रहा है। आज एक 25 मिनट का सेशन रौशनी जलाए रखेगा। चलो!`,
    },
  },
  kannada: {
    bad: {
      procrastinating: ({ taskStart }) =>
        `${taskStart} ಇನ್ನೂ ಓಪನ್ ಆಗಿಲ್ವಾ? ದಿನವಿಡೀ "ಈಗ ಶುರು ಮಾಡ್ತೀನಿ" ಅಂತಿದ್ದೀಯಾ. 25 ನಿಮಿಷ ಲಾಕ್ ಇನ್ ಆಗು. ಈಗಲೇ!`,
      task_delayed: ({ taskStart }) => `${taskStart} ಮತ್ತೆ ಮುಂದೂಡಿದೆ. ಇದು ಪ್ಲಾನಿಂಗ್ ಅಲ್ಲ, ಟೈಮ್ ಪಾಸ್. 25 ನಿಮಿಷ ಈಗಲೇ ಶುರು ಮಾಡು.`,
      timer_not_started: ({ task }) => `ಟೈಮರ್ ಇನ್ನೂ 25:00 ನಲ್ಲೇ ಇದೆ, ${task} ತಾನಾಗೇ ಮುಗಿಯಲ್ಲ. START ಒತ್ತಿ ಶುರು ಮಾಡು.`,
      streak_dying: ({ streakStart }) => `${streakStart} ಉಸಿರು ಹಿಡಿದು ಕೂತಿದೆ. ಮಧ್ಯರಾತ್ರಿ ಒಳಗೆ ಒಂದು 25-ನಿಮಿಷದ ಸೆಷನ್ ಮುಗಿಸು.`,
    },
    mid: {
      procrastinating: ({ taskStart }) =>
        `ಪ್ಲಾನಿಂಗ್ ಜಾಸ್ತಿ, ಆಕ್ಷನ್ ಸೊನ್ನೆ. ${taskStart} ಇನ್ನೂ ಮುಟ್ಟಿಲ್ಲ. ಒಂದು ನಿಜವಾದ ಸ್ಟೆಪ್ ತಗೋ.`,
      task_delayed: ({ taskStart }) => `ಮತ್ತೆ ಲೇಟ್? ನೋಟ್ಸ್ ಚೆನ್ನಾಗಿದೆ, ಪ್ರೋಗ್ರೆಸ್ ಇಲ್ಲ. ${taskStart}, 25 ನಿಮಿಷ ಶುರು ಮಾಡು.`,
      timer_not_started: ({ taskStart }) =>
        `ಟೈಮರ್ ಶುರುವಾಗಿಲ್ಲ. ಪ್ಲಾನ್ ರೆಡಿ ಇದೆ — ${taskStart} ಮುಗಿಸಲು ಈಗ START ಒತ್ತಿ.`,
      streak_dying: ({ streakStart }) => `${streakStart} ಮಂಕಾಗುತ್ತಿದೆ. ಒಂದು 25-ನಿಮಿಷದ ಸೆಷನ್ ಮಾಡಿ ಕಾಪಾಡಿಕೋ.`,
    },
    good: {
      procrastinating: ({ task }) => `ಆರಾ ಫುಲ್ ಹೈ ಇದೆ! ಮುಂದೆ: ${task} — 25 ನಿಮಿಷ ಮಾಡಿ ಸ್ಟ್ರೀಕ್ ಇನ್ನಷ್ಟು ಬಲಪಡಿಸು!`,
      task_delayed: ({ taskStart }) => `ಲೆಜೆಂಡ್ಸ್ ಕೂಡ ಬ್ರೇಕ್ ತಗೊಳ್ತಾರೆ. ${taskStart} ಇವತ್ತೇ ಮುಗಿಸಬಹುದು — 25 ನಿಮಿಷ ಲಾಕ್ ಇನ್ ಆಗು!`,
      timer_not_started: ({ taskStart }) => `ಟೈಮರ್ ಕಾಯ್ತಿದೆ ಚಾಂಪ್! ${taskStart}, 25 ನಿಮಿಷ, ಇನ್ನೊಂದು ಆರಾ ಗೆಲುವು!`,
      streak_dying: ({ streakStart }) => `${streakStart} ಭರ್ಜರಿಯಾಗಿದೆ! ಇವತ್ತಿನ 25-ನಿಮಿಷದ ಸೆಷನ್ ಜ್ವಾಲೆ ಉಳಿಸುತ್ತೆ. ಶುರು ಮಾಡು!`,
    },
  },
  malayalam: {
    bad: {
      procrastinating: ({ taskStart }) =>
        `${taskStart} ഇപ്പോഴും തുറന്നിട്ടില്ലേ? ദിവസം മുഴുവൻ "ഇപ്പോൾ തുടങ്ങാം" എന്ന് പറയുന്നു. 25 മിനിറ്റ് ലോക്ക് ഇൻ ചെയ്യൂ!`,
      task_delayed: ({ taskStart }) => `${taskStart} വീണ്ടും നീട്ടിവെച്ചു. ഇത് പ്ലാനിംഗ് അല്ല, സമയം കളയലാണ്. 25 മിനിറ്റ് ഇപ്പോൾ തുടങ്ങൂ.`,
      timer_not_started: ({ task }) => `ടൈമർ ഇപ്പോഴും 25:00-ൽ ആണ്, ${task} താനേ തീരില്ല. START അമർത്തൂ.`,
      streak_dying: ({ streakStart }) => `${streakStart} അപകടത്തിലാണ്. അർദ്ധരാത്രിക്ക് മുമ്പ് ഒരു 25-മിനിറ്റ് സെഷൻ ചെയ്യൂ.`,
    },
    mid: {
      procrastinating: ({ taskStart }) =>
        `പ്ലാനിംഗ് ധാരാളം, പ്രവൃത്തി പൂജ്യം. ${taskStart} ഇതുവരെ തൊട്ടിട്ടില്ല. ഒരു യഥാർത്ഥ സ്റ്റെപ്പ് തുടങ്ങൂ.`,
      task_delayed: ({ taskStart }) => `വീണ്ടും വൈകിയോ? പ്ലാൻ ഭംഗിയുണ്ട്, പുരോഗതി ഇല്ല. ${taskStart}, 25 മിനിറ്റ് തുടങ്ങൂ.`,
      timer_not_started: ({ taskStart }) =>
        `ടൈമർ തുടങ്ങിയില്ല. വൈബ് ഉണ്ട്, പ്ലാൻ ഉണ്ട് — ${taskStart} പൂർത്തിയാക്കാൻ START അമർത്തൂ.`,
      streak_dying: ({ streakStart }) => `${streakStart} മങ്ങുകയാണ്. ഒരു 25-മിനിറ്റ് സെഷൻ ചെയ്ത് അത് നിലനിർത്തൂ.`,
    },
    good: {
      procrastinating: ({ task }) => `ഓറ ഫുൾ ഹൈ ആണ്! അടുത്തത്: ${task} — 25 മിനിറ്റ് ചെയ്ത് സ്ട്രീക്ക് ഉയർത്തൂ!`,
      task_delayed: ({ taskStart }) => `ലെജൻഡ്സും ഇടയ്ക്ക് ബ്രേക്ക് എടുക്കും. ${taskStart} ഇന്നും തീർക്കാം — 25 മിനിറ്റ് ലോക്ക് ഇൻ ചെയ്യൂ!`,
      timer_not_started: ({ taskStart }) => `ടൈമർ കാത്തിരിക്കുന്നു ചാമ്പ്! ${taskStart}, 25 മിനിറ്റ്, ഒരു ഓറ കൂടി നേടൂ!`,
      streak_dying: ({ streakStart }) => `${streakStart} ലെജൻഡറിയാണ്! ഇന്നത്തെ 25-മിനിറ്റ് സെഷൻ തീനാളം കത്തിച്ചുവെക്കും!`,
    },
  },
  telugu: {
    bad: {
      procrastinating: ({ taskStart }) =>
        `${taskStart} ఇంకా ఓపెన్ చేయలేదా? రోజంతా "ఇప్పుడే స్టార్ట్" అంటున్నావు. 25 నిమిషాలు లాక్ ఇన్ అవ్వు. ఇప్పుడే!`,
      task_delayed: ({ taskStart }) => `${taskStart} మళ్ళీ వాయిదా వేశావు. ఇది ప్లానింగ్ కాదు, లార్పింగ్. 25 నిమిషాలు ఇప్పుడే మొదలుపెట్టు.`,
      timer_not_started: ({ task }) => `టైమర్ ఇంకా 25:00 దగ్గరే ఉంది, ${task} దానంతట అదే పూర్తి కాదు. START నొక్కు.`,
      streak_dying: ({ streakStart }) => `${streakStart} వెంటిలేటర్ మీద ఉంది. అర్ధరాత్రి లోపు ఒక 25-నిమిషాల సెషన్ పూర్తి చేయి.`,
    },
    mid: {
      procrastinating: ({ taskStart }) =>
        `ప్లానింగ్ ఎక్కువ, పని సున్నా. ${taskStart} ఇంకా ముట్టుకోలేదు. ఒక అసలైన స్టెప్ మొదలుపెట్టు.`,
      task_delayed: ({ taskStart }) => `మళ్ళీ లేట్? నోట్స్ బాగున్నాయి, ప్రోగ్రెస్ సున్నా. ${taskStart}, 25 నిమిషాలు స్టార్ట్ చెయ్.`,
      timer_not_started: ({ taskStart }) =>
        `టైమర్ స్టార్ట్ కాలేదు. ప్లాన్ రెడీగా ఉంది — ${taskStart} పూర్తి చేయడానికి START నొక్కు.`,
      streak_dying: ({ streakStart }) => `${streakStart} తగ్గిపోతోంది. ఒక 25-నిమిషాల సెషన్ చేసి కాపాడుకో.`,
    },
    good: {
      procrastinating: ({ task }) => `ఆరా ఫుల్ హై! నెక్స్ట్: ${task} — 25 నిమిషాలు చేసి స్ట్రీక్ ఇంకా పెంచు!`,
      task_delayed: ({ taskStart }) => `లెజెండ్స్ కూడా బ్రేక్ తీసుకుంటారు. ${taskStart} ఈరోజే పూర్తి చేయొచ్చు — 25 నిమిషాలు లాక్ ఇన్ అవ్వు!`,
      timer_not_started: ({ taskStart }) => `టైమర్ వెయిట్ చేస్తోంది ఛాంప్! ${taskStart}, 25 నిమిషాలు, ఇంకో ఆరా విన్!`,
      streak_dying: ({ streakStart }) => `${streakStart} లెజెండరీగా ఉంది! ఈరోజు 25-నిమిషాల సెషన్ జ్వాలను నిలబెడుతుంది!`,
    },
  },
};

/** Build the exact title/body/tone for a scenario, state, character, task and language. */
export function buildReminder(input: ReminderInput): Reminder {
  const tier = input.tier;
  const character = input.character;
  const language = input.language ?? DEFAULT_LANGUAGE;
  const tone = toneForTier(tier);
  const stateLabel = stateLabelFor(tier, character);
  const label = taskLabel(input.task);
  const task = label === "That task" ? "that task" : label;
  const streak = Math.max(0, Math.floor(input.streak ?? 0));
  const ctx: BodyCtx = {
    taskStart: capFirst(task),
    task,
    streakStart: streakPhrase(streak, language),
  };

  return {
    scenario: input.scenario,
    tier,
    character,
    stateLabel,
    tone,
    language,
    title: `${stateLabel} ${TITLE_SUFFIX[language]}`,
    body: BODIES[language][tier][input.scenario](ctx),
    taskLabel: label,
  };
}

/* ------------------------------ quiet hours ------------------------------ */

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseTimeToMinutes(value: string): number | null {
  const match = TIME_RE.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Local-time quiet window. Supports overnight windows such as 22:00 → 07:00. */
export function isInQuietHours(settings: ReminderSettings, now: Date = new Date()): boolean {
  if (!settings.quietEnabled) return false;
  const start = parseTimeToMinutes(settings.quietStart);
  const end = parseTimeToMinutes(settings.quietEnd);
  if (start === null || end === null || start === end) return false;
  const current = now.getHours() * 60 + now.getMinutes();
  if (start < end) return current >= start && current < end;
  return current >= start || current < end;
}

/** If currently quiet, when does this quiet window end? Otherwise null. */
export function quietHoursEndAt(settings: ReminderSettings, now: Date = new Date()): Date | null {
  if (!isInQuietHours(settings, now)) return null;
  const end = parseTimeToMinutes(settings.quietEnd);
  if (end === null) return null;
  const result = new Date(now.getTime());
  result.setHours(Math.floor(end / 60), end % 60, 0, 0);
  if (result.getTime() <= now.getTime()) result.setDate(result.getDate() + 1);
  return result;
}

export function formatClock(date: Date): string {
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

/* ----------------------------- frequency cap ----------------------------- */

export interface CapCheck {
  allowed: boolean;
  code: "ok" | "cooldown" | "cap";
  remaining: number;
  recentCount: number;
  nextAllowedAt: number | null;
}

/** Sliding window: max 3 per rolling hour, and at least 10 min between sends. */
export function checkFrequencyCap(history: readonly number[], nowMs: number): CapCheck {
  const recent = history
    .filter((t) => Number.isFinite(t) && t <= nowMs && nowMs - t < FREQUENCY_CAP.windowMs)
    .sort((a, b) => a - b);
  const remaining = Math.max(0, FREQUENCY_CAP.maxPerWindow - recent.length);

  if (recent.length > 0) {
    const cooldownEnd = recent[recent.length - 1] + FREQUENCY_CAP.minGapMs;
    if (nowMs < cooldownEnd) {
      return {
        allowed: false,
        code: "cooldown",
        remaining,
        recentCount: recent.length,
        nextAllowedAt: cooldownEnd,
      };
    }
  }

  if (recent.length >= FREQUENCY_CAP.maxPerWindow) {
    return {
      allowed: false,
      code: "cap",
      remaining: 0,
      recentCount: recent.length,
      nextAllowedAt: recent[0] + FREQUENCY_CAP.windowMs,
    };
  }

  return { allowed: true, code: "ok", remaining, recentCount: recent.length, nextAllowedAt: null };
}

function minutesUntil(at: number, nowMs: number): number {
  return Math.max(1, Math.ceil((at - nowMs) / 60000));
}

export interface GateResult {
  allowed: boolean;
  code: "off" | "quiet" | "cooldown" | "cap" | "ok";
  message: string;
  retryAt: number | null;
  remaining: number;
  recentCount: number;
}

/** Single gate for automatic reminders: master switch -> quiet hours -> cap. */
export function autoGate(settings: ReminderSettings, history: readonly number[], nowMs: number): GateResult {
  const cap = checkFrequencyCap(history, nowMs);

  if (!settings.autoEnabled) {
    return {
      allowed: false,
      code: "off",
      message: "Auto reminders are off. Demo roasts still work below.",
      retryAt: null,
      remaining: cap.remaining,
      recentCount: cap.recentCount,
    };
  }

  const now = new Date(nowMs);
  if (isInQuietHours(settings, now)) {
    const end = quietHoursEndAt(settings, now);
    return {
      allowed: false,
      code: "quiet",
      message: `Quiet hours — auto roasts paused until ${end ? formatClock(end) : settings.quietEnd}.`,
      retryAt: end ? end.getTime() : null,
      remaining: cap.remaining,
      recentCount: cap.recentCount,
    };
  }

  if (cap.code === "cooldown" && cap.nextAllowedAt !== null) {
    return {
      allowed: false,
      code: "cooldown",
      message: `Cooldown — next auto roast in ${minutesUntil(cap.nextAllowedAt, nowMs)} min.`,
      retryAt: cap.nextAllowedAt,
      remaining: cap.remaining,
      recentCount: cap.recentCount,
    };
  }

  if (cap.code === "cap" && cap.nextAllowedAt !== null) {
    return {
      allowed: false,
      code: "cap",
      message: `Hourly cap hit (${FREQUENCY_CAP.maxPerWindow}/hour) — resets in ${minutesUntil(cap.nextAllowedAt, nowMs)} min.`,
      retryAt: cap.nextAllowedAt,
      remaining: 0,
      recentCount: cap.recentCount,
    };
  }

  return {
    allowed: true,
    code: "ok",
    message: "Auto roasts armed. We're watching.",
    retryAt: null,
    remaining: cap.remaining,
    recentCount: cap.recentCount,
  };
}

/* ------------------------------- settings -------------------------------- */

export function sanitizeSettings(raw: unknown): ReminderSettings {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const validTime = (value: unknown, fallback: string) =>
    typeof value === "string" && parseTimeToMinutes(value) !== null ? value : fallback;
  return {
    autoEnabled: typeof source.autoEnabled === "boolean" ? source.autoEnabled : DEFAULT_SETTINGS.autoEnabled,
    quietEnabled: typeof source.quietEnabled === "boolean" ? source.quietEnabled : DEFAULT_SETTINGS.quietEnabled,
    quietStart: validTime(source.quietStart, DEFAULT_SETTINGS.quietStart),
    quietEnd: validTime(source.quietEnd, DEFAULT_SETTINGS.quietEnd),
  };
}

function hasStorage(): boolean {
  return typeof localStorage !== "undefined";
}

export function loadReminderSettings(): ReminderSettings {
  if (!hasStorage()) return { ...DEFAULT_SETTINGS };
  try {
    return sanitizeSettings(JSON.parse(localStorage.getItem(REMINDER_SETTINGS_KEY) ?? "null"));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveReminderSettings(settings: ReminderSettings): void {
  if (!hasStorage()) return;
  try {
    localStorage.setItem(REMINDER_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* storage blocked/full: settings still live for this session */
  }
}

export function loadReminderHistory(): number[] {
  if (!hasStorage()) return [];
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(REMINDER_HISTORY_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((t): t is number => typeof t === "number" && Number.isFinite(t) && t > 0).slice(-50);
  } catch {
    return [];
  }
}

export function saveReminderHistory(history: readonly number[]): void {
  if (!hasStorage()) return;
  try {
    localStorage.setItem(REMINDER_HISTORY_KEY, JSON.stringify(history.slice(-50)));
  } catch {
    /* ignore */
  }
}

/* --------------------------- browser adapters ---------------------------- */

function nativeNotifications(): typeof Notification | null {
  if (typeof window === "undefined") return null;
  const N = (window as unknown as { Notification?: typeof Notification }).Notification;
  return N && typeof N.requestPermission === "function" ? N : null;
}

export function browserNotificationPermission(): NotificationSupport {
  const N = nativeNotifications();
  return N ? N.permission : "unsupported";
}

/** Call this synchronously from a click handler so browsers allow the prompt. */
export async function requestBrowserNotificationPermission(): Promise<NotificationSupport> {
  const N = nativeNotifications();
  if (!N) return "unsupported";
  try {
    return await N.requestPermission();
  } catch {
    return N.permission;
  }
}

/**
 * Show a native reminder if the browser already granted permission.
 * `onClick` runs after focusing the tab — used for deep-linking to the task or Teach Back.
 */
export function showBrowserReminder(reminder: Pick<Reminder, "title" | "body">, onClick?: () => void): boolean {
  const Native = nativeNotifications();
  if (!Native || Native.permission !== "granted") return false;
  try {
    const notification = new Native(reminder.title, {
      body: reminder.body,
      tag: "lockin-roast",
      icon: "/notify-icon.svg",
      badge: "/notify-icon.svg",
    });
    notification.onclick = () => {
      window.focus();
      try {
        onClick?.();
      } catch {
        /* deep-link handler must never break notification cleanup */
      }
      notification.close();
    };
    return true;
  } catch {
    return false;
  }
}
