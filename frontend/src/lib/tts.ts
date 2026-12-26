import type { Character } from "../types";

/**
 * Browser SpeechSynthesis fallback used only when Bulbul TTS is unavailable (mock mode / API failure).
 * Picks the most natural, gender-matched Indian voice available on the device so the male coach
 * sounds male and the female coach sounds female instead of the default robotic OS voice.
 */

const FEMALE_HINTS = [
  "female",
  "woman",
  "zira",
  "heera",
  "swara",
  "kalpana",
  "samantha",
  "neerja",
  "veena",
  "lekha",
  "simran",
  "shreya",
  "google हिन्दी",
  "google hindi",
  "google us english",
];
const MALE_HINTS = ["male", "man", "ravi", "prabhat", "madhur", "arjun", "alex", "daniel", "google uk english male"];
const NATURAL_HINTS = ["natural", "neural", "online", "premium", "enhanced", "multilingual"];
const ROBOTIC_HINTS = ["compact", "espeak", "robot", "festival"];

export function browserSpeechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

function scoreVoice(voice: SpeechSynthesisVoice, langTag: string, character: Character): number {
  const name = `${voice.name} ${voice.voiceURI}`.toLowerCase();
  const vLang = voice.lang.toLowerCase().replace("_", "-");
  const want = langTag.toLowerCase();
  let score = 0;
  if (vLang.startsWith(want)) score += 50;
  else if (want.startsWith(vLang.split("-")[0]) || vLang.startsWith("hi")) score += 18;
  else if (want.startsWith("en") && vLang.startsWith("en-in")) score += 22;
  const hints = character === "female" ? FEMALE_HINTS : MALE_HINTS;
  const other = character === "female" ? MALE_HINTS : FEMALE_HINTS;
  if (hints.some((h) => name.includes(h))) score += 30;
  if (other.some((h) => name.includes(h))) score -= 35;
  if (NATURAL_HINTS.some((h) => name.includes(h))) score += 14;
  if (ROBOTIC_HINTS.some((h) => name.includes(h))) score -= 20;
  if (voice.localService) score += 4;
  return score;
}

function pickVoice(langTag: string, character: Character): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;
  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -Infinity;
  for (const v of voices) {
    const s = scoreVoice(v, langTag, character);
    if (s > bestScore) {
      bestScore = s;
      best = v;
    }
  }
  return bestScore > 0 ? best : null;
}

/** Speak text with the gender-matched voice. Resolves when speech finishes (or immediately if unsupported). */
export function speakWithBrowser(text: string, langTag: string, character: Character): Promise<boolean> {
  if (!browserSpeechSupported() || !text.trim()) return Promise.resolve(false);
  return new Promise<boolean>((resolve) => {
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const run = () => {
        const utter = new SpeechSynthesisUtterance(text);
        const voice = pickVoice(langTag, character);
        if (voice) utter.voice = voice;
        utter.lang = voice?.lang || langTag;
        utter.rate = character === "female" ? 1.06 : 1.0;
        utter.pitch = character === "female" ? 1.35 : 0.7;
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(safety);
          resolve(true);
        };
        const safety = window.setTimeout(done, Math.max(4000, text.length * 110));
        utter.onend = done;
        utter.onerror = done;
        synth.speak(utter);
      };
      // Some browsers return an empty voice list until the async list loads.
      if (synth.getVoices().length === 0) {
        let fired = false;
        const onVoices = () => {
          if (fired) return;
          fired = true;
          run();
        };
        synth.addEventListener?.("voiceschanged", onVoices, { once: true });
        window.setTimeout(onVoices, 250);
      } else {
        run();
      }
    } catch {
      resolve(false);
    }
  });
}
