/**
 * Language rules shared by the UI (pure functions, no runtime imports so
 * `node --test` can load this .ts directly).
 *
 * english  -> English (Latin script), Bulbul en-IN
 * hinglish -> Hinglish, Hindi + English mix in Roman script only (default), Bulbul hi-IN
 * hindi    -> Hindi in Devanagari script, Bulbul hi-IN
 */

export type Language = "english" | "hinglish" | "hindi";
export type BubbleTier = "bad" | "mid" | "good";

export const LANGUAGES: Language[] = ["hinglish", "hindi", "english"];
export const DEFAULT_LANGUAGE: Language = "hinglish";

export const LANGUAGE_LABEL: Record<Language, string> = {
  english: "English",
  hinglish: "Hinglish",
  hindi: "हिंदी",
};

export const LANGUAGE_NAME: Record<Language, string> = {
  english: "English",
  hinglish: "Hinglish (Roman)",
  hindi: "Hindi (Devanagari)",
};

/** Unknown / missing URL values fall back to Hinglish. */
export function normalizeLanguage(value: unknown): Language {
  return value === "english" || value === "hinglish" || value === "hindi" ? value : DEFAULT_LANGUAGE;
}

/** Bulbul locale: Hinglish + Hindi both use hi-IN; English uses en-IN. */
export function bulbulLanguageCode(language: Language): "en-IN" | "hi-IN" {
  return language === "english" ? "en-IN" : "hi-IN";
}

export const DEFAULT_BUBBLES: Record<Language, Record<BubbleTier, string>> = {
  english: {
    bad: "Bro… we need to talk about your screen time. Name the task and lock in.",
    mid: "Aesthetic planning again? Cute. Say the task and lock in for real.",
    good: "Okay LOCKED IN. Streak's alive — drop the next task and keep cooking.",
  },
  hinglish: {
    bad: "Bro… screen time ka kya scene hai? Task bata aur lock in kar.",
    mid: "Phir aesthetic planning? Cute. Task bol aur is baar sach mein lock in kar.",
    good: "Okay LOCKED IN! Streak zinda hai — next task daal aur jamke reh.",
  },
  hindi: {
    bad: "भई… स्क्रीन टाइम का क्या हाल है? टास्क बता और लॉक इन कर।",
    mid: "फिर एस्थेटिक प्लानिंग? क्यूट। टास्क बोल और इस बार सच में लॉक इन कर।",
    good: "ओके लॉक्ड इन! स्ट्रीक ज़िंदा है — अगला टास्क डाल और जमे रह।",
  },
};

export function defaultBubble(language: Language, tier: BubbleTier): string {
  return DEFAULT_BUBBLES[normalizeLanguage(language)][tier];
}
