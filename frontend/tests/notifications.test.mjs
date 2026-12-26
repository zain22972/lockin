import assert from "node:assert/strict";
import test from "node:test";

import {
  AUTO_RULES,
  DEFAULT_LANGUAGE,
  DEFAULT_SETTINGS,
  FREQUENCY_CAP,
  REMINDER_SCENARIOS,
  autoGate,
  buildReminder,
  checkFrequencyCap,
  isInQuietHours,
  loadReminderSettings,
  quietHoursEndAt,
  sanitizeSettings,
  taskLabel,
  toneForTier,
} from "../src/lib/notifications.ts";

const HOUR = 60 * 60 * 1000;
const MIN = 60 * 1000;
const at = (hour, minute = 0) => new Date(2026, 11, 25, hour, minute, 0, 0);
const quietOff = { ...DEFAULT_SETTINGS, autoEnabled: true, quietEnabled: false };
const quietOn = { autoEnabled: true, quietEnabled: true, quietStart: "22:00", quietEnd: "07:00" };
const LANGS = ["hyderabadi", "hinglish", "hindi", "english", "kannada", "malayalam", "telugu"];
const DEVANAGARI = /[\u0900-\u097F]/;
const KANNADA = /[\u0C80-\u0CFF]/;
const MALAYALAM = /[\u0D00-\u0D7F]/;
const TELUGU = /[\u0C00-\u0C7F]/;

test("tone mapping: Cooked/Girlllll strong, Performative medium, Locked/Girl Boss hype", () => {
  assert.equal(toneForTier("bad"), "strong");
  assert.equal(toneForTier("mid"), "medium");
  assert.equal(toneForTier("good"), "hype");
});

test("default reminder language is Hyderabadi with local slang", () => {
  assert.equal(DEFAULT_LANGUAGE, "hyderabadi");
  const r = buildReminder({ scenario: "procrastinating", tier: "bad", character: "male", task: "RAG notes" });
  assert.equal(r.language, "hyderabadi");
  assert.equal(r.title, "Cooked Bot dekh raha hai.");
  assert.match(r.body, /RAG notes abhi bhi band hai/);
  assert.match(r.body, /Khol aur 25 minute lock in kar/);
  assert.doesNotMatch(r.body, DEVANAGARI);
});

test("example: Cooked Bot watching. RAG notes still closed? (english)", () => {
  const r = buildReminder({
    scenario: "procrastinating",
    tier: "bad",
    character: "male",
    task: "RAG notes",
    language: "english",
  });
  assert.equal(r.title, "Cooked Bot watching.");
  assert.equal(
    r.body,
    'RAG notes still closed? You\'ve been "about to start" all day. Open it and lock in for 25. NOW.',
  );
  assert.equal(r.tone, "strong");
  assert.equal(r.stateLabel, "Cooked Bot");
});

test("strong tone uses Girlllll for female bad state", () => {
  const r = buildReminder({
    scenario: "task_delayed",
    tier: "bad",
    character: "female",
    task: "RAG notes",
    language: "english",
  });
  assert.equal(r.title, "Girlllll watching.");
  assert.equal(r.tone, "strong");
  assert.match(r.body, /larping/);
});

test("medium tone uses Performative Bot / Performative Girlie", () => {
  const male = buildReminder({
    scenario: "procrastinating",
    tier: "mid",
    character: "male",
    task: "RAG notes",
    language: "english",
  });
  const female = buildReminder({
    scenario: "timer_not_started",
    tier: "mid",
    character: "female",
    task: "RAG notes",
    language: "english",
  });
  assert.equal(male.title, "Performative Bot watching.");
  assert.equal(male.tone, "medium");
  assert.equal(female.title, "Performative Girlie watching.");
  assert.equal(female.tone, "medium");
});

test("hype tone uses Locked In Bot / Girl Boss and never roasts", () => {
  const male = buildReminder({
    scenario: "procrastinating",
    tier: "good",
    character: "male",
    task: "RAG notes",
    streak: 4,
    language: "english",
  });
  const female = buildReminder({
    scenario: "streak_dying",
    tier: "good",
    character: "female",
    task: "RAG notes",
    streak: 4,
    language: "english",
  });
  assert.equal(male.title, "Locked In Bot watching.");
  assert.equal(male.tone, "hype");
  assert.equal(female.title, "Girl Boss watching.");
  assert.equal(female.tone, "hype");
  for (const r of [male, female]) {
    assert.match(r.body, /Let's go!|You've got this!|legendary|aura/);
    assert.doesNotMatch(r.body, /larping|flatline|No excuses|NOW\./);
  }
});

test("every scenario x tier x character x language builds complete localized copy", () => {
  const tiers = ["bad", "mid", "good"];
  const characters = ["male", "female"];
  for (const language of LANGS) {
    for (const scenario of REMINDER_SCENARIOS) {
      for (const tier of tiers) {
        for (const character of characters) {
          const r = buildReminder({
            scenario: scenario.id,
            tier,
            character,
            task: "study RAG, I keep scrolling",
            streak: 3,
            language,
          });
          assert.ok(r.body.length > 20, `${language}/${tier}/${scenario.id}`);
          assert.ok(!r.body.includes("undefined"));
          assert.ok(!r.body.includes("{"));
          assert.ok(!r.body.includes("That task") || scenario.id === "procrastinating");
          assert.equal(r.tone, toneForTier(tier));
          assert.equal(r.language, language);
          if (language === "hindi") {
            assert.match(r.title, DEVANAGARI);
            assert.match(r.body, DEVANAGARI);
            assert.ok(r.title.endsWith("देख रहा है।"));
          } else if (language === "kannada") {
            assert.match(r.title, KANNADA);
            assert.match(r.body, KANNADA);
            assert.ok(r.title.endsWith("ನೋಡ್ತಿದ್ದಾನೆ."));
          } else if (language === "malayalam") {
            assert.match(r.title, MALAYALAM);
            assert.match(r.body, MALAYALAM);
            assert.ok(r.title.endsWith("നോക്കുന്നുണ്ട്."));
          } else if (language === "telugu") {
            assert.match(r.title, TELUGU);
            assert.match(r.body, TELUGU);
            assert.ok(r.title.endsWith("చూస్తున్నాడు."));
          } else {
            assert.ok(r.title.endsWith("watching.") || r.title.endsWith("dekh raha hai."));
            assert.doesNotMatch(r.body, DEVANAGARI);
          }
        }
      }
    }
  }
});

test("Hyderabadi reminders use local slang in Roman script", () => {
  const bad = buildReminder({ scenario: "timer_not_started", tier: "bad", character: "male", task: "RAG notes", language: "hyderabadi" });
  assert.match(bad.body, /START dabaa\. Bahane nakko\./);
  const good = buildReminder({ scenario: "streak_dying", tier: "good", character: "female", task: "RAG notes", streak: 2, language: "hyderabadi" });
  assert.equal(good.title, "Girl Boss dekh raha hai.");
  assert.match(good.body, /Hau chal!/);
  for (const s of REMINDER_SCENARIOS) {
    const r = buildReminder({ scenario: s.id, tier: "bad", character: "male", task: "RAG notes", language: "hyderabadi" });
    assert.doesNotMatch(r.body, DEVANAGARI);
    assert.ok(/[a-z]/i.test(r.body));
  }
});

test("Hindi reminders are Devanagari; Hinglish stay Roman", () => {
  const hindi = buildReminder({ scenario: "task_delayed", tier: "bad", character: "male", task: "RAG notes", language: "hindi" });
  assert.equal(hindi.title, "Cooked Bot देख रहा है।");
  assert.match(hindi.body, /लार्पिंग है/);
  assert.match(hindi.body, DEVANAGARI);

  const hinglish = buildReminder({ scenario: "task_delayed", tier: "bad", character: "male", task: "RAG notes", language: "hinglish" });
  assert.equal(hinglish.title, "Cooked Bot watching.");
  assert.match(hinglish.body, /larping hai/);
  assert.doesNotMatch(hinglish.body, DEVANAGARI);
});

test("hype tone never roasts in any language", () => {
  const roastWords = /larping|flatline|No excuses|NOW\.|लार्पिंग|बहाने नहीं|Bahane nakko/;
  const hypeWords = {
    hyderabadi: /Hau|Tu kar lega|legendary|aura/i,
    hinglish: /Let's go!|You've got this!|legendary|Aura/i,
    hindi: /चलो!|तू कर लेगा|लेजेंडरी|ऑरा/,
    english: /Let's go!|You've got this!|legendary|aura/,
    kannada: /ಆರಾ|ಲೆಜೆಂಡ್ಸ್|ಚಾಂಪ್|ಭರ್ಜರಿ/,
    malayalam: /ഓറ|ലെജൻഡ്സ|ചാമ്പ്|ലെജൻഡറി/,
    telugu: /ఆరా|లెజెండ్స్|ఛాంప్|లెజెండరీ/,
  };
  for (const language of LANGS) {
    for (const scenario of REMINDER_SCENARIOS) {
      const r = buildReminder({ scenario: scenario.id, tier: "good", character: "female", task: "RAG notes", streak: 3, language });
      assert.doesNotMatch(r.body, roastWords, `${language}/${scenario.id}`);
      assert.match(r.body, hypeWords[language], `${language}/${scenario.id}`);
    }
  }
});

test("streak copy includes the streak number, with a fallback for zero", () => {
  const withStreak = buildReminder({
    scenario: "streak_dying",
    tier: "bad",
    character: "male",
    task: "RAG notes",
    streak: 7,
    language: "english",
  });
  const noStreak = buildReminder({
    scenario: "streak_dying",
    tier: "bad",
    character: "male",
    task: "RAG notes",
    language: "english",
  });
  assert.match(withStreak.body, /^7-day streak is on life support/);
  assert.match(noStreak.body, /^Your streak is on life support/);

  const hindiStreak = buildReminder({ scenario: "streak_dying", tier: "bad", character: "male", task: "RAG notes", streak: 7, language: "hindi" });
  assert.match(hindiStreak.body, /^7-दिन का स्ट्रीक वेंटिलेटर/);
  const hindiNoStreak = buildReminder({ scenario: "streak_dying", tier: "bad", character: "male", task: "RAG notes", language: "hindi" });
  assert.match(hindiNoStreak.body, /^तेरा स्ट्रीक वेंटिलेटर/);
});

test("taskLabel cleans raw procrastination sentences", () => {
  assert.equal(taskLabel("RAG notes"), "RAG notes");
  assert.equal(taskLabel("Bro I need study RAG, I keep scrolling"), "RAG notes");
  assert.equal(taskLabel("I need to study RAG embeddings, I keep scrolling"), "RAG embeddings");
  assert.equal(taskLabel("I gotta finish my history essay tonight"), "finish my history essay tonight");
  assert.equal(taskLabel("   "), "That task");
  assert.equal(taskLabel(null), "That task");
  assert.ok(taskLabel("x".repeat(100)).length <= 56);
});

test("quiet hours: overnight window 22:00 to 07:00", () => {
  assert.equal(isInQuietHours(quietOn, at(21, 59)), false);
  assert.equal(isInQuietHours(quietOn, at(22, 0)), true);
  assert.equal(isInQuietHours(quietOn, at(23, 30)), true);
  assert.equal(isInQuietHours(quietOn, at(0, 0)), true);
  assert.equal(isInQuietHours(quietOn, at(6, 59)), true);
  assert.equal(isInQuietHours(quietOn, at(7, 0)), false);
  assert.equal(isInQuietHours(quietOn, at(12, 0)), false);
});

test("quiet hours: same-day window, disabled, and empty window", () => {
  const day = { ...quietOn, quietStart: "13:00", quietEnd: "14:00" };
  assert.equal(isInQuietHours(day, at(12, 59)), false);
  assert.equal(isInQuietHours(day, at(13, 0)), true);
  assert.equal(isInQuietHours(day, at(13, 59)), true);
  assert.equal(isInQuietHours(day, at(14, 0)), false);
  assert.equal(isInQuietHours({ ...quietOn, quietEnabled: false }, at(23, 0)), false);
  assert.equal(isInQuietHours({ ...quietOn, quietStart: "22:00", quietEnd: "22:00" }, at(23, 0)), false);
});

test("quietHoursEndAt points at the next end boundary", () => {
  assert.equal(quietHoursEndAt(quietOn, at(23, 30)).getTime(), at(7, 0).getTime() + 24 * HOUR);
  assert.equal(quietHoursEndAt(quietOn, at(6, 30)).getTime(), at(7, 0).getTime());
  assert.equal(quietHoursEndAt(quietOn, at(12, 0)), null);
});

test("frequency cap: cooldown blocks for 10 min, then allows", () => {
  assert.equal(FREQUENCY_CAP.maxPerWindow, 3);
  assert.equal(FREQUENCY_CAP.minGapMs, 10 * MIN);

  const now = at(12, 0).getTime();
  const used = [now - 5 * MIN];
  const blocked = checkFrequencyCap(used, now);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.code, "cooldown");
  assert.equal(blocked.nextAllowedAt, now + 5 * MIN);
  assert.equal(blocked.remaining, 2);

  const ready = checkFrequencyCap([now - 11 * MIN], now);
  assert.equal(ready.allowed, true);
  assert.equal(ready.code, "ok");
  assert.equal(ready.remaining, 2);

  const boundary = checkFrequencyCap([now - 10 * MIN], now);
  assert.equal(boundary.allowed, true);
});

test("frequency cap: max 3 per rolling hour, old sends age out", () => {
  const now = at(12, 0).getTime();
  const maxed = [now - 50 * MIN, now - 30 * MIN, now - 11 * MIN];
  const blocked = checkFrequencyCap(maxed, now);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.code, "cap");
  assert.equal(blocked.remaining, 0);
  assert.equal(blocked.nextAllowedAt, now + 10 * MIN);

  // 65 min ago fell out of the window -> only 2 recent, allowed again.
  const aged = checkFrequencyCap([now - 65 * MIN, now - 30 * MIN, now - 11 * MIN], now);
  assert.equal(aged.allowed, true);
  assert.equal(aged.remaining, 1);
  assert.equal(aged.recentCount, 2);
});

test("frequency cap ignores future timestamps and handles empty history", () => {
  const now = at(12, 0).getTime();
  const fresh = checkFrequencyCap([], now);
  assert.equal(fresh.allowed, true);
  assert.equal(fresh.remaining, 3);
  assert.equal(fresh.recentCount, 0);
  const future = checkFrequencyCap([now + HOUR], now);
  assert.equal(future.allowed, true);
});

test("autoGate: master switch, quiet hours, cooldown, cap, and ok", () => {
  const now = at(23, 30).getTime();
  const off = autoGate({ ...quietOn, autoEnabled: false }, [], now);
  assert.equal(off.allowed, false);
  assert.equal(off.code, "off");

  const quiet = autoGate(quietOn, [], now);
  assert.equal(quiet.allowed, false);
  assert.equal(quiet.code, "quiet");
  assert.match(quiet.message, /paused until 07:00/);
  assert.equal(quiet.retryAt, at(7, 0).getTime() + 24 * HOUR);

  const noon = at(12, 0).getTime();
  const cooldown = autoGate(quietOff, [noon - 4 * MIN], noon);
  assert.equal(cooldown.allowed, false);
  assert.equal(cooldown.code, "cooldown");
  assert.match(cooldown.message, /in 6 min/);

  const capped = autoGate(quietOff, [noon - 50 * MIN, noon - 30 * MIN, noon - 11 * MIN], noon);
  assert.equal(capped.allowed, false);
  assert.equal(capped.code, "cap");
  assert.match(capped.message, /Hourly cap hit \(3\/hour\)/);

  const ok = autoGate(quietOff, [], noon);
  assert.equal(ok.allowed, true);
  assert.equal(ok.code, "ok");
  assert.equal(ok.remaining, 3);
  assert.equal(ok.retryAt, null);
});

test("autoGate checks quiet hours before the frequency cap", () => {
  const now = at(23, 30).getTime();
  const result = autoGate(quietOn, [now - 50 * MIN, now - 30 * MIN, now - 11 * MIN], now);
  assert.equal(result.code, "quiet");
});

test("sanitizeSettings accepts valid values and falls back safely", () => {
  const clean = sanitizeSettings({ autoEnabled: true, quietEnabled: false, quietStart: "21:15", quietEnd: "06:45" });
  assert.deepEqual(clean, { autoEnabled: true, quietEnabled: false, quietStart: "21:15", quietEnd: "06:45" });

  assert.deepEqual(sanitizeSettings(null), DEFAULT_SETTINGS);
  assert.deepEqual(sanitizeSettings("nope"), DEFAULT_SETTINGS);
  assert.deepEqual(sanitizeSettings({ autoEnabled: "yes", quietStart: "25:00", quietEnd: "7am" }), DEFAULT_SETTINGS);
});

test("auto rules match the documented trigger thresholds", () => {
  assert.equal(AUTO_RULES.timerNotStartedMs, 2 * MIN);
  assert.equal(AUTO_RULES.procrastinatingIdleMs, 10 * MIN);
  assert.equal(AUTO_RULES.streakDyingHour, 20);
});

test("loadReminderSettings falls back when localStorage is unavailable (Node)", () => {
  assert.deepEqual(loadReminderSettings(), DEFAULT_SETTINGS);
});
