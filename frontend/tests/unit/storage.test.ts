import { describe, expect, it } from "vitest";
import {
  DEFAULT_APP_SETTINGS,
  LEGACY_PROGRESS_KEY,
  STORAGE_KEYS,
  STORAGE_VERSION,
  clearAll,
  emptyProgress,
  loadAppSettings,
  loadAwardedEvents,
  loadMomentum,
  loadProgress,
  loadReminderHistory,
  loadReminders,
  loadTranscript,
  loadWardrobe,
  sanitizeAppSettings,
  sanitizeMomentum,
  sanitizeProgress,
  sanitizeTranscript,
  sanitizeWardrobe,
  saveAppSettings,
  saveAwardedEvents,
  saveMomentum,
  saveProgress,
  saveReminderHistory,
  saveReminders,
  saveTranscript,
  saveWardrobe,
  type StorageLike,
} from "../../src/lib/storage";
import { applyMomentumEvent, createMomentum } from "../../src/lib/momentum";
import { DEFAULT_SETTINGS as DEFAULT_REMINDER_SETTINGS } from "../../src/lib/notifications";
import { appendTranscript } from "../../src/lib/transcript";
import type { Card, Progress } from "../../src/types";

class MemoryStorage implements StorageLike {
  data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.has(key) ? (this.data.get(key) as string) : null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, String(value));
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
}

class BrokenStorage implements StorageLike {
  getItem(): string | null {
    throw new Error("blocked");
  }
  setItem(): void {
    throw new Error("quota exceeded");
  }
  removeItem(): void {
    throw new Error("blocked");
  }
}

const T0 = 1_700_000_000_000;

const sampleCard: Card = {
  id: "drop:session:1",
  name: "Locked In Bot",
  character: "male",
  tier: "good",
  rarity: "Epic",
  hp: 80,
  type: "Focus",
  moves: ["Deep Focus", "Aura Farm", "Lock In"],
  earnedAt: T0,
};

describe("storage envelope + versioning", () => {
  it("writes {version:2, data} envelopes and reads them back", () => {
    const s = new MemoryStorage();
    saveProgress({ aura: 50, streak: 2, sessions: 3, cards: [sampleCard], lastSessionDate: "2026-12-25" }, s);
    const raw = JSON.parse(s.getItem(STORAGE_KEYS.progress) as string);
    expect(raw.version).toBe(STORAGE_VERSION);
    expect(raw.version).toBe(2);
    expect(raw.data.aura).toBe(50);
    expect(loadProgress(s)).toEqual({ aura: 50, streak: 2, sessions: 3, cards: [sampleCard], lastSessionDate: "2026-12-25" });
  });

  it("preserves optional Series 1 card metadata fields without altering legacy cards", () => {
    const s = new MemoryStorage();
    const enriched: Card = {
      ...sampleCard,
      id: "drop:spec:1",
      catalogId: "spec-feynman-sensei",
      seriesNumber: 13,
      tagline: "Explained the concept from scratch.",
      unlockHint: "Pass a Teach Back verification modal",
      eventType: "teach_back_pass",
    };
    saveProgress({ aura: 10, streak: 1, sessions: 1, cards: [sampleCard, enriched], lastSessionDate: "2026-12-25" }, s);
    const loaded = loadProgress(s);
    expect(loaded.cards[0]).toEqual(sampleCard);
    expect(loaded.cards[1]).toEqual(enriched);
  });

  it("falls back to defaults for wrong versions, corrupt JSON and unknown shapes", () => {
    const s = new MemoryStorage();
    s.setItem(STORAGE_KEYS.progress, JSON.stringify({ version: 1, data: { aura: 999 } }));
    expect(loadProgress(s)).toEqual(emptyProgress());
    s.setItem(STORAGE_KEYS.progress, "{not json");
    expect(loadProgress(s)).toEqual(emptyProgress());
    s.setItem(STORAGE_KEYS.progress, JSON.stringify({ version: 2, data: { aura: "lots", streak: -4 } }));
    expect(loadProgress(s)).toEqual(emptyProgress());
    s.setItem(STORAGE_KEYS.settings, JSON.stringify({ version: 2, data: { language: "klingon", theme: "hacker", roastTier: "nuclear", timerMinutes: 999 } }));
    expect(loadAppSettings(s)).toEqual(DEFAULT_APP_SETTINGS);
  });

  it("never throws when storage is missing, blocked or full", () => {
    const broken = new BrokenStorage();
    expect(loadProgress(broken)).toEqual(emptyProgress());
    expect(loadAppSettings(broken)).toEqual(DEFAULT_APP_SETTINGS);
    expect(loadWardrobe(broken)).toEqual(sanitizeWardrobe(null));
    expect(loadMomentum(broken).score).toBe(60);
    expect(loadTranscript(broken)).toEqual([]);
    expect(loadAwardedEvents(broken)).toEqual([]);
    expect(loadReminders(broken)).toEqual(DEFAULT_REMINDER_SETTINGS);
    expect(loadReminderHistory(broken)).toEqual([]);
    expect(() => saveProgress(emptyProgress(), broken)).not.toThrow();
    expect(() => saveAppSettings(DEFAULT_APP_SETTINGS, broken)).not.toThrow();
    expect(() => clearAll(broken)).not.toThrow();

    expect(loadProgress(null)).toEqual(emptyProgress());
    expect(loadAppSettings(null)).toEqual(DEFAULT_APP_SETTINGS);
    expect(loadWardrobe(null)).toEqual(sanitizeWardrobe(null));
    expect(loadMomentum(null).score).toBe(60);
    expect(loadTranscript(null)).toEqual([]);
    expect(loadAwardedEvents(null)).toEqual([]);
  });
});

describe("legacy v1 migration", () => {
  it("migrates lockin_progress_v1 into the v2 envelope exactly once", () => {
    const s = new MemoryStorage();
    const legacy: Progress = { aura: 185, streak: 3, sessions: 4, cards: [sampleCard], lastSessionDate: "2026-12-20" };
    s.setItem(LEGACY_PROGRESS_KEY, JSON.stringify(legacy));
    const loaded = loadProgress(s);
    expect(loaded).toEqual(legacy);
    expect(s.getItem(STORAGE_KEYS.progress)).not.toBeNull();
    expect(JSON.parse(s.getItem(STORAGE_KEYS.progress) as string).version).toBe(2);

    // Once v2 exists it wins over the legacy key.
    s.setItem(LEGACY_PROGRESS_KEY, JSON.stringify({ ...legacy, aura: 1 }));
    expect(loadProgress(s).aura).toBe(185);
  });

  it("drops malformed legacy cards and ignores corrupt legacy data", () => {
    const s = new MemoryStorage();
    s.setItem(
      LEGACY_PROGRESS_KEY,
      JSON.stringify({ aura: 12, streak: 1, sessions: 2, cards: [sampleCard, { id: "bad" }, null] }),
    );
    const loaded = loadProgress(s);
    expect(loaded.aura).toBe(12);
    expect(loaded.cards).toEqual([sampleCard]);

    const s2 = new MemoryStorage();
    s2.setItem(LEGACY_PROGRESS_KEY, "{oops");
    expect(loadProgress(s2)).toEqual(emptyProgress());

    const s3 = new MemoryStorage();
    s3.setItem(LEGACY_PROGRESS_KEY, JSON.stringify({ unrelated: true }));
    expect(loadProgress(s3)).toEqual(emptyProgress());

    // sanitizeProgress guards directly too
    expect(sanitizeProgress({ aura: 5, cards: [{ ...sampleCard, rarity: "Mythic" }] }).cards).toEqual([]);
  });
});

describe("validated slices", () => {
  it("round-trips app settings and sanitizes each field", () => {
    const s = new MemoryStorage();
    const settings = {
      language: "hindi" as const,
      character: "female" as const,
      roastTier: "unfiltered" as const,
      theme: "neon" as const,
      checkInMinutes: 10,
      timerMinutes: 45,
    };
    saveAppSettings(settings, s);
    expect(loadAppSettings(s)).toEqual(settings);

    const cleaned = sanitizeAppSettings({
      language: "hinglish",
      character: "robot",
      roastTier: "mild",
      theme: "sunset",
      checkInMinutes: 0,
      timerMinutes: 2.5,
    });
    expect(cleaned).toEqual({
      language: "hinglish",
      character: "male",
      roastTier: "mild",
      theme: "sunset",
      checkInMinutes: DEFAULT_APP_SETTINGS.checkInMinutes,
      timerMinutes: DEFAULT_APP_SETTINGS.timerMinutes,
    });
  });

  it("stores bot customization per bot and validates values", () => {
    const s = new MemoryStorage();
    const wardrobe = {
      male: { glasses: "round" as const, headphones: false, hoodie: true, auraColor: "#3dffa8" },
      female: { glasses: "none" as const, headphones: true, hoodie: false, auraColor: "#ff3fa4" },
    };
    saveWardrobe(wardrobe, s);
    expect(loadWardrobe(s)).toEqual(wardrobe);

    const bad = sanitizeWardrobe({
      male: { glasses: "laser", headphones: "yes", hoodie: 1, auraColor: "red" },
      female: null,
    });
    expect(bad.male).toEqual(sanitizeWardrobe(null).male);
    expect(bad.female).toEqual(sanitizeWardrobe(null).female);
    expect(bad.male.glasses).toBe("shades");
  });

  it("round-trips momentum with events and pending penalties", () => {
    const s = new MemoryStorage();
    let m = createMomentum();
    m = applyMomentumEvent(m, { type: "timer_done", at: T0 });
    m = applyMomentumEvent(m, { type: "abandon", at: T0 + 1 });
    saveMomentum(m, s);
    const loaded = loadMomentum(s);
    expect(loaded.score).toBe(70);
    expect(loaded.pending).toHaveLength(1);
    expect(loaded.eventLog).toHaveLength(1);
    expect(loaded.seq).toBe(m.seq);

    expect(sanitizeMomentum({ score: 140, mood: "nope", pending: [{ kind: "x" }] }).score).toBe(100);
    expect(sanitizeMomentum({ score: 140, mood: "nope", pending: [{ kind: "x" }] }).mood).toBe("mid");
    expect(sanitizeMomentum({ score: "high" }).score).toBe(60);
  });

  it("round-trips transcript entries and caps/drops invalid ones", () => {
    const s = new MemoryStorage();
    let entries = appendTranscript([], { at: T0, kind: "user_prompt", text: "  study   RAG  ", id: "e1" });
    entries = appendTranscript(entries, { at: T0 + 1, kind: "bot_reply", text: "Stop larping.", id: "e2" });
    saveTranscript(entries, s);
    expect(loadTranscript(s)).toEqual([
      { id: "e1", at: T0, kind: "user_prompt", text: "study RAG" },
      { id: "e2", at: T0 + 1, kind: "bot_reply", text: "Stop larping." },
    ]);

    const raw = [
      { id: "ok", at: T0, kind: "system", text: "fine" },
      { id: "bad-kind", at: T0, kind: "hacker", text: "no" },
      { id: "bad-at", at: "yesterday", kind: "system", text: "no" },
      { id: "empty", at: T0, kind: "system", text: "   " },
      null,
    ];
    expect(sanitizeTranscript(raw)).toEqual([{ id: "ok", at: T0, kind: "system", text: "fine" }]);
  });

  it("keeps awarded card event ids unique and valid", () => {
    const s = new MemoryStorage();
    const ids = ["session:1", "streak:3", "session:1", 42, "", "checkin:abc"];
    saveAwardedEvents(ids as string[], s);
    expect(loadAwardedEvents(s)).toEqual(["session:1", "streak:3", "checkin:abc"]);
  });

  it("preserves the v1 reminder keys and formats", () => {
    const s = new MemoryStorage();
    const settings = { ...DEFAULT_REMINDER_SETTINGS, autoEnabled: true, quietStart: "23:15" };
    saveReminders(settings, s);
    expect(JSON.parse(s.getItem(STORAGE_KEYS.reminders) as string)).toEqual(settings);
    expect(loadReminders(s)).toEqual(settings);

    saveReminderHistory([T0, T0 + 1000], s);
    expect(loadReminderHistory(s)).toEqual([T0, T0 + 1000]);

    s.setItem(STORAGE_KEYS.reminders, "{broken");
    expect(loadReminders(s)).toEqual(DEFAULT_REMINDER_SETTINGS);
    s.setItem(STORAGE_KEYS.reminderHistory, JSON.stringify([T0, "x", -1, null]));
    expect(loadReminderHistory(s)).toEqual([T0]);
  });

  it("clearAll removes every storage key including the legacy one", () => {
    const s = new MemoryStorage();
    saveProgress(emptyProgress(), s);
    s.setItem(LEGACY_PROGRESS_KEY, "{}");
    saveAppSettings(DEFAULT_APP_SETTINGS, s);
    saveWardrobe(sanitizeWardrobe(null), s);
    saveReminders(DEFAULT_REMINDER_SETTINGS, s);
    clearAll(s);
    expect(s.data.size).toBe(0);
  });
});
