import type { Language } from "./language";

export interface OnboardingStep {
  title: string;
  body: string;
}

export interface OnboardingCopy {
  lang: string;
  skip: string;
  close: string;
  back: string;
  next: string;
  tryIt: string;
  stepOf: (n: number) => string;
  dotsLabel: string;
  steps: [OnboardingStep, OnboardingStep, OnboardingStep];
  /**
   * One-line public-safe roasts shown on the shared result card. They never include
   * the private task text that the in-app bot roast can reference.
   */
  publicRoasts: { bad: string; mid: string; good: string };
}

export const TRY_IT_TASK = "Study RAG, I keep scrolling";

export const ONBOARDING_COPY: Record<Language, OnboardingCopy> = {
  english: {
    lang: "en",
    skip: "Skip",
    close: "Close guide",
    back: "Back",
    next: "Next",
    tryIt: "Try it",
    stepOf: (n) => `Step ${n} of 3`,
    dotsLabel: "Onboarding progress",
    steps: [
      { title: "Speak or type your task", body: "Say what you keep delaying — or type it." },
      { title: "The bot roasts you and makes a plan", body: "You get one roast and three clear steps." },
      { title: "Finish the timer and earn a card", body: "Lock in, finish, and pull a collectible card." },
    ],
    publicRoasts: {
      bad: "Cooked today. Tomorrow we lock in.",
      mid: "All that planning — the real work starts now.",
      good: "No larping. Just receipts.",
    },
  },
  hinglish: {
    lang: "hi-Latn",
    skip: "Skip",
    close: "Guide band karo",
    back: "Back",
    next: "Next",
    tryIt: "Try karo",
    stepOf: (n) => `Step ${n} / 3`,
    dotsLabel: "Onboarding progress",
    steps: [
      { title: "Apna kaam bolo ya likho", body: "Jo kaam taal rahe ho, use bolo ya likho." },
      { title: "Bot taane maarega aur plan banayega", body: "Ek roast aur teen saaf steps milenge." },
      { title: "Timer khatam karo aur card jeeto", body: "Lock in karo, finish karo, card uthao." },
    ],
    publicRoasts: {
      bad: "Aaj cooked. Kal lock in.",
      mid: "Planning ho gayi — asli kaam ab shuru.",
      good: "No larping. Sirf receipts.",
    },
  },
  hyderabadi: {
    lang: "hi-Latn",
    skip: "Skip",
    close: "Guide band karo",
    back: "Back",
    next: "Next",
    tryIt: "Try karo",
    stepOf: (n) => `Step ${n} / 3`,
    dotsLabel: "Onboarding progress",
    steps: [
      { title: "Apna kaam bolo ya likho", body: "Jo kaam taal rahe ho, usko bolo ya likho." },
      { title: "Bot taane maarega, plan banayega", body: "Ek roast aur teen seedhe steps milenge." },
      { title: "Timer poora karo, card uthao", body: "Lock in karo, khatam karo, card le lo." },
    ],
    publicRoasts: {
      bad: "Aaj cooked. Kal lock in.",
      mid: "Planning ho gayi — asli kaam ab shuru.",
      good: "No larping. Sirf receipts.",
    },
  },
  hindi: {
    lang: "hi",
    skip: "छोड़ें",
    close: "गाइड बंद करें",
    back: "पीछे",
    next: "आगे",
    tryIt: "ट्राई करें",
    stepOf: (n) => `स्टेप ${n} / 3`,
    dotsLabel: "ऑनबोर्डिंग प्रगति",
    steps: [
      { title: "अपना काम बोलें या लिखें", body: "जो काम टाल रहे हो, उसे बोलो या लिखो।" },
      { title: "बॉट ताना मारेगा और प्लान बनाएगा", body: "एक ताना और तीन साफ कदम मिलेंगे।" },
      { title: "टाइमर पूरा करो और कार्ड जीतो", body: "लॉक इन करो, खत्म करो और कार्ड पाओ।" },
    ],
    publicRoasts: {
      bad: "आज कुक्ड। कल लॉक इन।",
      mid: "प्लानिंग हो गई — असली काम अब शुरू।",
      good: "नो लार्पिंग। सिर्फ रसीदें।",
    },
  },
  kannada: {
    lang: "kn",
    skip: "ಸ್ಕಿಪ್",
    close: "ಗೈಡ್ ಮುಚ್ಚಿ",
    back: "ಹಿಂದೆ",
    next: "ಮುಂದೆ",
    tryIt: "ಪ್ರಯತ್ನಿಸಿ",
    stepOf: (n) => `ಹಂತ ${n} / 3`,
    dotsLabel: "ಆನ್‌ಬೋರ್ಡಿಂಗ್ ಪ್ರಗತಿ",
    steps: [
      { title: "ನಿಮ್ಮ ಕೆಲಸವನ್ನು ಹೇಳಿ ಅಥವಾ ಬರೆಯಿರಿ", body: "ಮುಂದೂಡುತ್ತಿರುವ ಕೆಲಸವನ್ನು ಹೇಳಿ ಅಥವಾ ಬರೆಯಿರಿ." },
      { title: "ಬಾಟ್ ರೋಸ್ಟ್ ಮಾಡಿ ಪ್ಲಾನ್ ಕೊಡುತ್ತದೆ", body: "ಒಂದು ರೋಸ್ಟ್ ಮತ್ತು ಮೂರು ಸ್ಪಷ್ಟ ಹೆಜ್ಜೆಗಳು." },
      { title: "ಟೈಮರ್ ಮುಗಿಸಿ ಕಾರ್ಡ್ ಗೆಲ್ಲಿರಿ", body: "ಲಾಕ್ ಇನ್ ಮಾಡಿ, ಮುಗಿಸಿ, ಕಾರ್ಡ್ ಪಡೆಯಿರಿ." },
    ],
    publicRoasts: {
      bad: "ಇವತ್ತು ಕುಕ್ಡ್. ನಾಳೆ ಲಾಕ್ ಇನ್.",
      mid: "ಪ್ಲಾನಿಂಗ್ ಆಯ್ತು — ಅಸಲಿ ಕೆಲಸ ಈಗ ಶುರು.",
      good: "ನೋ ಲಾರ್ಪಿಂಗ್. ಬರೀ ರಸೀದಿ.",
    },
  },
  malayalam: {
    lang: "ml",
    skip: "ഒഴിവാക്കുക",
    close: "ഗൈഡ് അടയ്ക്കുക",
    back: "പിന്നോട്ട്",
    next: "അടുത്തത്",
    tryIt: "പരീക്ഷിക്കുക",
    stepOf: (n) => `ഘട്ടം ${n} / 3`,
    dotsLabel: "ഓൺബോർഡിംഗ് പുരോഗതി",
    steps: [
      { title: "നിങ്ങളുടെ ജോലി പറയൂ, അല്ലെങ്കിൽ എഴുതൂ", body: "മാറ്റിവെക്കുന്ന ജോലി പറയൂ, അല്ലെങ്കിൽ എഴുതൂ." },
      { title: "ബോട്ട് രോസ്റ്റ് ചെയ്ത് പ്ലാൻ തരും", body: "ഒരു രോസ്റ്റും മൂന്ന് വ്യക്തമായ ഘട്ടങ്ങളും." },
      { title: "ടൈമർ പൂർത്തിയാക്കി കാർഡ് നേടൂ", body: "ലോക്ക് ഇൻ ചെയ്ത് പൂർത്തിയാക്കി കാർഡ് നേടൂ." },
    ],
    publicRoasts: {
      bad: "ഇന്ന് കുക്കഡ്. നാളെ ലോക്ക് ഇൻ.",
      mid: "പ്ലാനിംഗ് കഴിഞ്ഞു — യഥാർത്ഥ ജോലി ഇനി തുടങ്ങാം.",
      good: "ലാർപിംഗ് വേണ്ട. റസീറ്റുകൾ മതി.",
    },
  },
  telugu: {
    lang: "te",
    skip: "స్కిప్",
    close: "గైడ్ మూసివేయండి",
    back: "వెనుకకు",
    next: "తదుపరి",
    tryIt: "ప్రయత్నించండి",
    stepOf: (n) => `స్టెప్ ${n} / 3`,
    dotsLabel: "ఆన్‌బోర్డింగ్ పురోగతి",
    steps: [
      { title: "మీ పనిని చెప్పండి లేదా రాయండి", body: "వాయిదా వేస్తున్న పనిని చెప్పండి లేదా రాయండి." },
      { title: "బాట్ రోస్ట్ చేసి ప్లాన్ ఇస్తుంది", body: "ఒక రోస్ట్, మూడు స్పష్టమైన స్టెప్పులు." },
      { title: "టైమర్ పూర్తి చేసి కార్డ్ గెలవండి", body: "లాక్ ఇన్ చేయండి, పూర్తి చేయండి, కార్డ్ పొందండి." },
    ],
    publicRoasts: {
      bad: "ఈరోజు కుక్డ్. రేపు లాక్ ఇన్.",
      mid: "ప్లానింగ్ అయ్యింది — అసలు పని ఇప్పుడే మొదలు.",
      good: "లార్పింగ్ లేదు. రసీదులే చాలు.",
    },
  },
};

export function onboardingCopy(language: Language): OnboardingCopy {
  return ONBOARDING_COPY[language] ?? ONBOARDING_COPY.english;
}

export type OnboardingSeen = "done" | "skipped";

export function localOnboardingSeen(): boolean {
  try {
    if (window.localStorage.getItem("lockin_onboarding_v1") === "1") return true;
  } catch {
    /* fall back to session storage */
  }
  try {
    return window.sessionStorage.getItem("lockin_onboarding_v1") === "1";
  } catch {
    return false;
  }
}

export function markOnboardingSeen(status: OnboardingSeen): void {
  try {
    window.localStorage.setItem("lockin_onboarding_v1", "1");
    window.localStorage.setItem("lockin_onboarding_status", status);
  } catch {
    try {
      window.sessionStorage.setItem("lockin_onboarding_v1", "1");
      window.sessionStorage.setItem("lockin_onboarding_status", status);
    } catch {
      /* storage unavailable: the in-memory state still prevents re-opening this session */
    }
  }
}
