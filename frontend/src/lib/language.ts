/**
 * Language rules shared by the UI (pure functions, no runtime imports so
 * `node --test` can load this .ts directly).
 *
 * hyderabadi -> Hyderabadi Hindi with local slang in Roman script (default), Bulbul hi-IN
 * hinglish    -> Hinglish, Hindi + English mix in Roman script only, Bulbul hi-IN
 * hindi       -> Hindi in Devanagari script, Bulbul hi-IN
 * english     -> English (Latin script), Bulbul en-IN
 */

export type Language = "hyderabadi" | "hinglish" | "hindi" | "english";
export type BubbleTier = "bad" | "mid" | "good";

export const LANGUAGES: Language[] = ["hyderabadi", "hinglish", "hindi", "english"];
export const DEFAULT_LANGUAGE: Language = "hyderabadi";

export const LANGUAGE_LABEL: Record<Language, string> = {
  hyderabadi: "Hyderabadi",
  hinglish: "Hinglish",
  hindi: "हिंदी",
  english: "English",
};

export const LANGUAGE_NAME: Record<Language, string> = {
  hyderabadi: "Hyderabadi (Roman)",
  hinglish: "Hinglish (Roman)",
  hindi: "Hindi (Devanagari)",
  english: "English",
};

/** Unknown / missing URL values fall back to Hyderabadi. */
export function normalizeLanguage(value: unknown): Language {
  return value === "hyderabadi" || value === "hinglish" || value === "hindi" || value === "english"
    ? value
    : DEFAULT_LANGUAGE;
}

/** Bulbul locale: Hyderabadi + Hinglish + Hindi all use hi-IN; English uses en-IN. */
export function bulbulLanguageCode(language: Language): "en-IN" | "hi-IN" {
  return language === "english" ? "en-IN" : "hi-IN";
}

export const DEFAULT_BUBBLES: Record<Language, Record<BubbleTier, string>> = {
  hyderabadi: {
    bad: "Bhai… screen time ka kya scene hai? Task bata aur lock in kar, kaiku scroll kar raha hai.",
    mid: "Phir aesthetic planning? Mast. Task bol aur is baar sach mein lock in kar.",
    good: "Hau! LOCKED IN. Streak zinda hai — next task daal aur jamke reh.",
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
  english: {
    bad: "Bro… we need to talk about your screen time. Name the task and lock in.",
    mid: "Aesthetic planning again? Cute. Say the task and lock in for real.",
    good: "Okay LOCKED IN. Streak's alive — drop the next task and keep cooking.",
  },
};

export function defaultBubble(language: Language, tier: BubbleTier): string {
  return DEFAULT_BUBBLES[normalizeLanguage(language)][tier];
}
