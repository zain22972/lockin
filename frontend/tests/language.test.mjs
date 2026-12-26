import assert from "node:assert/strict";
import test from "node:test";

import {
  DEFAULT_BUBBLES,
  DEFAULT_LANGUAGE,
  LANGUAGES,
  LANGUAGE_LABEL,
  LANGUAGE_NAME,
  bulbulLanguageCode,
  defaultBubble,
  normalizeLanguage,
  speechRecognitionCode,
} from "../src/lib/language.ts";

const DEVANAGARI = /[\u0900-\u097F]/;
const KANNADA = /[\u0C80-\u0CFF]/;
const MALAYALAM = /[\u0D00-\u0D7F]/;
const TELUGU = /[\u0C00-\u0C7F]/;

test("default language is Hyderabadi; unknown URL values fall back to Hyderabadi", () => {
  assert.equal(DEFAULT_LANGUAGE, "hyderabadi");
  assert.equal(normalizeLanguage(null), "hyderabadi");
  assert.equal(normalizeLanguage(""), "hyderabadi");
  assert.equal(normalizeLanguage("french"), "hyderabadi");
  assert.equal(normalizeLanguage("english"), "english");
  assert.equal(normalizeLanguage("hindi"), "hindi");
  assert.equal(normalizeLanguage("hinglish"), "hinglish");
  assert.equal(normalizeLanguage("hyderabadi"), "hyderabadi");
  assert.equal(normalizeLanguage("kannada"), "kannada");
  assert.equal(normalizeLanguage("malayalam"), "malayalam");
  assert.equal(normalizeLanguage("telugu"), "telugu");
  assert.deepEqual(LANGUAGES, [
    "hyderabadi",
    "hinglish",
    "hindi",
    "english",
    "kannada",
    "malayalam",
    "telugu",
  ]);
});

test("labels and script names for all 7 languages", () => {
  assert.equal(LANGUAGE_LABEL.hyderabadi, "Hyderabadi");
  assert.equal(LANGUAGE_LABEL.hinglish, "Hinglish");
  assert.equal(LANGUAGE_LABEL.hindi, "हिंदी");
  assert.equal(LANGUAGE_LABEL.english, "English");
  assert.equal(LANGUAGE_LABEL.kannada, "ಕನ್ನಡ");
  assert.equal(LANGUAGE_LABEL.malayalam, "മലയാളം");
  assert.equal(LANGUAGE_LABEL.telugu, "తెలుగు");
  assert.equal(LANGUAGE_NAME.hyderabadi, "Hyderabadi (Roman)");
  assert.equal(LANGUAGE_NAME.hinglish, "Hinglish (Roman)");
  assert.equal(LANGUAGE_NAME.hindi, "Hindi (Devanagari)");
  assert.equal(LANGUAGE_NAME.kannada, "Kannada (ಕನ್ನಡ)");
  assert.equal(LANGUAGE_NAME.malayalam, "Malayalam (മലയാളം)");
  assert.equal(LANGUAGE_NAME.telugu, "Telugu (తెలుగు)");
});

test("Bulbul and Web Speech locales for all 7 languages", () => {
  assert.equal(bulbulLanguageCode("hyderabadi"), "hi-IN");
  assert.equal(bulbulLanguageCode("hinglish"), "hi-IN");
  assert.equal(bulbulLanguageCode("hindi"), "hi-IN");
  assert.equal(bulbulLanguageCode("english"), "en-IN");
  assert.equal(bulbulLanguageCode("kannada"), "kn-IN");
  assert.equal(bulbulLanguageCode("malayalam"), "ml-IN");
  assert.equal(bulbulLanguageCode("telugu"), "te-IN");

  assert.equal(speechRecognitionCode("hyderabadi"), "en-IN");
  assert.equal(speechRecognitionCode("hindi"), "hi-IN");
  assert.equal(speechRecognitionCode("kannada"), "kn-IN");
  assert.equal(speechRecognitionCode("malayalam"), "ml-IN");
  assert.equal(speechRecognitionCode("telugu"), "te-IN");
});

test("default bubbles follow selected language and script for every tier", () => {
  for (const lang of LANGUAGES) {
    for (const tier of ["bad", "mid", "good"]) {
      const text = defaultBubble(lang, tier);
      assert.equal(text, DEFAULT_BUBBLES[lang][tier]);
      assert.ok(text.length > 10);
      if (lang === "hindi") assert.match(text, DEVANAGARI);
      else if (lang === "kannada") assert.match(text, KANNADA);
      else if (lang === "malayalam") assert.match(text, MALAYALAM);
      else if (lang === "telugu") assert.match(text, TELUGU);
      else assert.doesNotMatch(text, DEVANAGARI);
    }
  }
  assert.match(defaultBubble("hyderabadi", "bad"), /Bhai|kaiku|scroll/i);
  assert.match(defaultBubble("hyderabadi", "good"), /Hau|jamke/i);
  assert.equal(defaultBubble("nonsense", "bad"), DEFAULT_BUBBLES.hyderabadi.bad);
});
