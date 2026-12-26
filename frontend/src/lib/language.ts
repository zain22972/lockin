/**
 * Language rules shared by the UI (pure functions, no runtime imports so
 * `node --test` can load this .ts directly).
 *
 * hyderabadi -> Hyderabadi Hindi with local slang in Roman script (default), Bulbul hi-IN
 * hinglish    -> Hinglish, Hindi + English mix in Roman script only, Bulbul hi-IN
 * hindi       -> Hindi in Devanagari script, Bulbul hi-IN
 * english     -> English (Latin script), Bulbul en-IN
 * kannada     -> Kannada (ಕನ್ನಡ), Bulbul kn-IN
 * malayalam   -> Malayalam (മലയാളം), Bulbul ml-IN
 * telugu      -> Telugu (తెలుగు), Bulbul te-IN
 */

export type Language = "hyderabadi" | "hinglish" | "hindi" | "english" | "kannada" | "malayalam" | "telugu";
export type BubbleTier = "bad" | "mid" | "good";
export type BulbulLocale = "en-IN" | "hi-IN" | "kn-IN" | "ml-IN" | "te-IN";

export const LANGUAGES: Language[] = [
  "hyderabadi",
  "hinglish",
  "hindi",
  "english",
  "kannada",
  "malayalam",
  "telugu",
];
export const DEFAULT_LANGUAGE: Language = "hyderabadi";

export const LANGUAGE_LABEL: Record<Language, string> = {
  hyderabadi: "Hyderabadi",
  hinglish: "Hinglish",
  hindi: "हिंदी",
  english: "English",
  kannada: "ಕನ್ನಡ",
  malayalam: "മലയാളം",
  telugu: "తెలుగు",
};

export const LANGUAGE_NAME: Record<Language, string> = {
  hyderabadi: "Hyderabadi (Roman)",
  hinglish: "Hinglish (Roman)",
  hindi: "Hindi (Devanagari)",
  english: "English",
  kannada: "Kannada (ಕನ್ನಡ)",
  malayalam: "Malayalam (മലയാളം)",
  telugu: "Telugu (తెలుగు)",
};

const LANGUAGE_SET = new Set<string>(LANGUAGES);

/** Unknown / missing URL values fall back to Hyderabadi. */
export function normalizeLanguage(value: unknown): Language {
  return typeof value === "string" && LANGUAGE_SET.has(value) ? (value as Language) : DEFAULT_LANGUAGE;
}

const BULBUL_LOCALE_MAP: Record<Language, BulbulLocale> = {
  hyderabadi: "hi-IN",
  hinglish: "hi-IN",
  hindi: "hi-IN",
  english: "en-IN",
  kannada: "kn-IN",
  malayalam: "ml-IN",
  telugu: "te-IN",
};

/** Bulbul BCP-47 locale for all 7 supported languages. */
export function bulbulLanguageCode(language: Language): BulbulLocale {
  return BULBUL_LOCALE_MAP[normalizeLanguage(language)];
}

/** Browser Web Speech API recognition locale (Romanized Hindi uses en-IN for clean Latin dictation). */
export function speechRecognitionCode(language: Language): BulbulLocale {
  const norm = normalizeLanguage(language);
  if (norm === "hyderabadi" || norm === "hinglish" || norm === "english") return "en-IN";
  return BULBUL_LOCALE_MAP[norm];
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
  kannada: {
    bad: "ಮಚ್ಚಾ… ಸ್ಕ್ರೀನ್ ಟೈಮ್ ಏನ್ ಕಥೆ? ಟಾಸ್ಕ್ ಹೇಳು ಮತ್ತು ಈಗಲೇ ಲಾಕ್ ಇನ್ ಆಗು!",
    mid: "ಮತ್ತೆ ಸುಮ್ಮನೆ ಎಸ್ಥೆಟಿಕ್ ಪ್ಲಾನಿಂಗ್? ಸರಿ, ಟಾಸ್ಕ್ ಹೇಳು — ಈ ಸಲ ನಿಜವಾಗ್ಲೂ ಲಾಕ್ ಇನ್ ಆಗು.",
    good: "ಸೂಪರ್ ಗುರು! ಲಾಕ್ಡ್ ಇನ್ ಆಗಿದ್ದೀಯಾ. ಸ್ಟ್ರೀಕ್ ಭರ್ಜರಿಯಾಗಿದೆ — ಮುಂದಿನ ಟಾಸ್ಕ್ ಶುರು ಮಾಡು!",
  },
  malayalam: {
    bad: "മച്ചാനേ… സ്ക്രീൻ ടൈം എന്താണ് അവസ്ഥ? ടാസ്ക് പറയൂ, ഇപ്പോൾ തന്നെ ലോക്ക് ഇൻ ചെയ്യൂ!",
    mid: "വീണ്ടും ഭംഗിയുള്ള പ്ലാനിംഗ് മാത്രമാണോ? ടാസ്ക് പറയൂ, ഇത്തവണ ശരിക്കും ലോക്ക് ഇൻ ചെയ്യൂ.",
    good: "അടിപൊളി! ലോക്ക്ഡ് ഇൻ ആണ്. സ്ട്രീക്ക് ജീവനോടെയുണ്ട് — അടുത്ത ടാസ്ക് തുടങ്ങൂ!",
  },
  telugu: {
    bad: "మావా… నీ స్క్రీన్ టైమ్ సంగతి ఏంటి? టాస్క్ చెప్పు, ఇప్పుడే లాక్ ఇన్ అవ్వు!",
    mid: "మళ్ళీ అందమైన ప్లానింగ్ మాత్రమేనా? టాస్క్ చెప్పు — ఈసారి నిజంగా లాక్ ఇన్ అవ్వు.",
    good: "సూపర్ మావా! లాక్డ్ ఇన్ అయ్యావు. స్ట్రీక్ అదిరిపోయింది — నెక్స్ట్ టాస్క్ స్టార్ట్ చెయ్!",
  },
};

const FEMALE_SALUTATIONS: Array<[RegExp, string]> = [
  [/\bBro(?=[,.…!?']|\s|$)/g, "Bestie"],
  [/\bbro(?=[,.…!?']|\s|$)/g, "bestie"],
  [/\bbhai(?=[,.…!?']|\s|$)/gi, "behen"],
  [/\bdude(?=[,.…!?']|\s|$)/gi, "girlie"],
  [/ಮಚ್ಚಾ/g, "ಗೆಳತಿ"],
  [/മച്ചാനേ|മച്ചാ/g, "കുട്ടീ"],
  [/మావా/g, "పిల్లా"],
  [/ಬ್ರೋ/g, "ಗೆಳತಿ"],
  [/బ్రో/g, "పిల్లా"],
  [/भई/g, "दीदी"],
];

/** Female coach: swap male-only salutations (Bro / bhai / macha / maava) for gender-matching ones. */
export function genderSalutation(text: string, character: "male" | "female" = "male"): string {
  if (character !== "female" || !text) return text;
  let out = text;
  for (const [re, repl] of FEMALE_SALUTATIONS) out = out.replace(re, repl);
  return out;
}

export function defaultBubble(language: Language, tier: BubbleTier, character: "male" | "female" = "male"): string {
  return genderSalutation(DEFAULT_BUBBLES[normalizeLanguage(language)][tier], character);
}
