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
} from "../src/lib/language.ts";

const DEVANAGARI = /[\u0900-\u097F]/;

test("default language is Hyderabadi; unknown URL values fall back to Hyderabadi", () => {
  assert.equal(DEFAULT_LANGUAGE, "hyderabadi");
  assert.equal(normalizeLanguage(null), "hyderabadi");
  assert.equal(normalizeLanguage(""), "hyderabadi");
  assert.equal(normalizeLanguage("french"), "hyderabadi");
  assert.equal(normalizeLanguage("english"), "english");
  assert.equal(normalizeLanguage("hindi"), "hindi");
  assert.equal(normalizeLanguage("hinglish"), "hinglish");
  assert.equal(normalizeLanguage("hyderabadi"), "hyderabadi");
  assert.deepEqual(LANGUAGES, ["hyderabadi", "hinglish", "hindi", "english"]);
});

test("labels: Hyderabadi / Hinglish / हिंदी / English and script names", () => {
  assert.equal(LANGUAGE_LABEL.hyderabadi, "Hyderabadi");
  assert.equal(LANGUAGE_LABEL.hinglish, "Hinglish");
  assert.equal(LANGUAGE_LABEL.hindi, "हिंदी");
  assert.equal(LANGUAGE_LABEL.english, "English");
  assert.equal(LANGUAGE_NAME.hyderabadi, "Hyderabadi (Roman)");
  assert.equal(LANGUAGE_NAME.hinglish, "Hinglish (Roman)");
  assert.equal(LANGUAGE_NAME.hindi, "Hindi (Devanagari)");
});

test("Bulbul locale: Hyderabadi/Hinglish/Hindi -> hi-IN, English -> en-IN", () => {
  assert.equal(bulbulLanguageCode("hyderabadi"), "hi-IN");
  assert.equal(bulbulLanguageCode("hinglish"), "hi-IN");
  assert.equal(bulbulLanguageCode("hindi"), "hi-IN");
  assert.equal(bulbulLanguageCode("english"), "en-IN");
});

test("default bubbles follow selected language for every tier", () => {
  for (const lang of LANGUAGES) {
    for (const tier of ["bad", "mid", "good"]) {
      const text = defaultBubble(lang, tier);
      assert.equal(text, DEFAULT_BUBBLES[lang][tier]);
      assert.ok(text.length > 10);
      if (lang === "hindi") assert.match(text, DEVANAGARI);
      else assert.doesNotMatch(text, DEVANAGARI);
    }
  }
  // Hyderabadi bubbles use local slang
  assert.match(defaultBubble("hyderabadi", "bad"), /Bhai|kaiku|scroll/i);
  assert.match(defaultBubble("hyderabadi", "good"), /Hau|jamke/i);
  assert.equal(defaultBubble("nonsense", "bad"), DEFAULT_BUBBLES.hyderabadi.bad);
});
