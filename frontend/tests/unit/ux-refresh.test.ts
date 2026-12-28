import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CHALLENGE_EXPIRED_MESSAGE,
  CHALLENGE_TTL_DAYS,
  activeChallengeIsLive,
  buildChallengeUrl,
  challengeOutcome,
  challengeRemainingLabel,
  newChallengeCode,
  parseUrlChallenge,
} from "../../src/lib/challenge";
import { MORE_SECTIONS, normalizeMoreSection, resolveTab } from "../../src/lib/navigation";
import { ONBOARDING_COPY, TRY_IT_TASK, localOnboardingSeen, markOnboardingSeen, onboardingCopy } from "../../src/lib/onboarding";
import { buildChallengeShareText, buildResultShareText, linkedinShareUrl, whatsappShareUrl, xShareUrl } from "../../src/lib/share";
import { STORAGE_KEYS, hasSavedLockInData, type StorageLike } from "../../src/lib/storage";
import type { Language } from "../../src/types";

function memStorage(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("navigation mapping", () => {
  it("maps primary and legacy tabs onto Home/Cards/Squad/More", () => {
    expect(resolveTab(null)).toEqual({ tab: "home", moreSection: "labs" });
    expect(resolveTab("home").tab).toBe("home");
    expect(resolveTab("lockin").tab).toBe("home");
    expect(resolveTab("overview").tab).toBe("home");
    expect(resolveTab("cards").tab).toBe("cards");
    expect(resolveTab("squad").tab).toBe("squad");
    expect(resolveTab("labs")).toEqual({ tab: "more", moreSection: "labs" });
    expect(resolveTab("roasts")).toEqual({ tab: "more", moreSection: "roasts" });
    expect(resolveTab("stats")).toEqual({ tab: "more", moreSection: "stats" });
    expect(resolveTab("more").tab).toBe("more");
    expect(resolveTab(null, { roomCode: "LOCK-AB12" }).tab).toBe("squad");
    expect(MORE_SECTIONS).toEqual(["labs", "roasts", "stats"]);
    expect(normalizeMoreSection("roasts")).toBe("roasts");
    expect(normalizeMoreSection("nope")).toBe("labs");
    expect(normalizeMoreSection(null)).toBe("labs");
  });
});

describe("URL-only challenges", () => {
  const now = 1_800_000_000_000;
  const futureSec = Math.floor(now / 1000) + 3 * 86_400;

  it("round-trips code, sender, score and expiry without any task text", () => {
    const url = buildChallengeUrl("https://lockin.example", {
      code: "LOCK-AB12",
      from: "Zaid",
      score: 73,
      expiresAt: now + 7 * 86_400_000,
    });
    const q = new URL(url).searchParams;
    expect(q.get("challenge")).toBe("v1");
    expect(q.get("code")).toBe("LOCK-AB12");
    expect(q.get("from")).toBe("Zaid");
    expect(q.get("score")).toBe("73");
    expect(url).not.toContain("task");
    expect(url).not.toContain("Study");

    const parsed = parseUrlChallenge(new URL(url).search, now);
    expect(parsed).toMatchObject({
      kind: "valid",
      code: "LOCK-AB12",
      from: "Zaid",
      score: 73,
      legacyTask: null,
    });
    if (parsed.kind === "valid") {
      expect(parsed.expiresAt).toBe((Math.floor((now + 7 * 86_400_000) / 1000)) * 1000);
    }
  });

  it("accepts milliseconds defensively and clamps the sender name", () => {
    const longName = "A".repeat(80);
    const parsed = parseUrlChallenge(
      `?challenge=v1&code=LOCK-AB12&from=${longName}&score=10&exp=${now + 86_400_000}`,
      now,
    );
    expect(parsed.kind).toBe("valid");
    if (parsed.kind === "valid") {
      expect(parsed.from.length).toBeLessThanOrEqual(32);
      expect(parsed.expiresAt).toBe(now + 86_400_000);
    }
  });

  it("treats expired, malformed, unknown-version and empty links as expired/broken with the exact message", () => {
    const cases = [
      `?challenge=v1&code=LOCK-AB12&from=Zaid&score=55&exp=${futureSec - 10 * 86_400}`,
      "?challenge=v1&code=BAD&from=Zaid&score=55&exp=9999999999",
      "?challenge=v1&code=LOCK-AB12&from=Zaid&score=120&exp=9999999999",
      "?challenge=v2&from=Zaid",
      "?challenge=&from=Zaid",
    ];
    for (const search of cases) {
      const parsed = parseUrlChallenge(search, now);
      expect(parsed.kind).toBe("expired");
      if (parsed.kind === "expired") {
        expect(["expired", "broken"]).toContain(parsed.reason);
        expect(parsed.legacyTask).toBeNull();
      }
    }
    expect(CHALLENGE_EXPIRED_MESSAGE).toBe("This challenge expired. Start your own.");
    expect(parseUrlChallenge("?seed=0", now)).toEqual({ kind: "none" });
  });

  it("keeps legacy task-bearing links valid for backwards compatibility", () => {
    const parsed = parseUrlChallenge("?challenge=Study%20DBMS%20normalization&from=Zaid", now);
    expect(parsed).toMatchObject({
      kind: "valid",
      from: "Zaid",
      legacyTask: "Study DBMS normalization",
      expiresAt: null,
      code: null,
    });
  });

  it("generates codes, labels and outcomes", () => {
    for (const r of [0, 0.1, 0.5, 0.999]) {
      expect(newChallengeCode(() => r)).toMatch(/^LOCK-[A-Z0-9]{4}$/);
    }
    expect(CHALLENGE_TTL_DAYS).toBe(7);
    expect(challengeRemainingLabel(now + 2.5 * 86_400_000, now)).toBe("2 days left");
    expect(challengeRemainingLabel(now + 3_600_000, now)).toBe("1 hour left");
    expect(challengeRemainingLabel(now - 1, now)).toBe("Expired");
    expect(activeChallengeIsLive({ code: "LOCK-AB12", from: "A", score: 1, expiresAt: now + 1, legacyTask: null }, now)).toBe(true);
    expect(activeChallengeIsLive({ code: null, from: "A", score: null, expiresAt: now, legacyTask: "x" }, now)).toBe(false);
    expect(activeChallengeIsLive(null, now)).toBe(false);
    expect(challengeOutcome(60, null)).toBe("none");
    expect(challengeOutcome(60, 60)).toBe("won");
    expect(challengeOutcome(59, 60)).toBe("lost");
  });
});

describe("onboarding copy + flags", () => {
  const languages: Language[] = ["english", "hinglish", "hyderabadi", "hindi", "kannada", "malayalam", "telugu"];

  it("has three non-empty steps and public roasts in all 7 languages", () => {
    expect(Object.keys(ONBOARDING_COPY).sort()).toEqual([...languages].sort());
    for (const lang of languages) {
      const copy = onboardingCopy(lang);
      expect(copy.steps).toHaveLength(3);
      for (const step of copy.steps) {
        expect(step.title.trim().length).toBeGreaterThan(0);
        expect(step.body.trim().length).toBeGreaterThan(0);
      }
      expect(copy.skip.trim().length).toBeGreaterThan(0);
      expect(copy.tryIt.trim().length).toBeGreaterThan(0);
      expect(copy.publicRoasts.bad.trim().length).toBeGreaterThan(0);
      expect(copy.publicRoasts.mid.trim().length).toBeGreaterThan(0);
      expect(copy.publicRoasts.good.trim().length).toBeGreaterThan(0);
    }
    expect(TRY_IT_TASK).toBe("Study RAG, I keep scrolling");
  });

  it("saves local and session fallbacks when storage works or throws", () => {
    const local = memStorage();
    const session = memStorage();
    vi.stubGlobal("window", { localStorage: local, sessionStorage: session });
    expect(localOnboardingSeen()).toBe(false);
    markOnboardingSeen("done");
    expect(local.map.get("lockin_onboarding_v1")).toBe("1");
    expect(local.map.get("lockin_onboarding_status")).toBe("done");
    expect(localOnboardingSeen()).toBe(true);

    const throwing: StorageLike = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    vi.stubGlobal("window", { localStorage: throwing, sessionStorage: memStorage() });
    expect(localOnboardingSeen()).toBe(false);
  });

  it("falls back to sessionStorage when localStorage throws", () => {
    const throwingLocal: StorageLike = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    const session = memStorage();
    vi.stubGlobal("window", { localStorage: throwingLocal, sessionStorage: session });
    expect(localOnboardingSeen()).toBe(false);
    markOnboardingSeen("skipped");
    expect(session.map.get("lockin_onboarding_v1")).toBe("1");
    expect(session.map.get("lockin_onboarding_status")).toBe("skipped");
    expect(localOnboardingSeen()).toBe(true);
  });
});

describe("saved-state detection for returning users", () => {
  it("detects real saved progress/settings/timer/squad data", () => {
    for (const key of [
      STORAGE_KEYS.progress,
      STORAGE_KEYS.settings,
      STORAGE_KEYS.bots,
      STORAGE_KEYS.momentum,
      STORAGE_KEYS.transcript,
      STORAGE_KEYS.awarded,
      STORAGE_KEYS.reminders,
      STORAGE_KEYS.reminderHistory,
      "lockin_ledger_v1",
      "lockin_timer_v1",
      "lockin_coop_room_v1",
    ]) {
      const s = memStorage();
      s.setItem(key, "{}");
      expect(hasSavedLockInData(s), key).toBe(true);
    }
  });

  it("ignores visitor-counter markers and onboarding flags, and survives blocked storage", () => {
    const s = memStorage();
    s.setItem("lockin_onboarding_v1", "1");
    s.setItem("lockin_onboarding_status", "done");
    s.setItem("lockin_visitor_id_v1", "abc");
    s.setItem("lockin_visited_v1", "1");
    expect(hasSavedLockInData(s)).toBe(false);
    expect(hasSavedLockInData(null)).toBe(false);
    const throwing: StorageLike = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {},
      removeItem: () => {},
    };
    expect(hasSavedLockInData(throwing)).toBe(false);
  });
});

describe("public share text (no private task text)", () => {
  it("result share includes stats + canned roast + app link only", () => {
    const text = buildResultShareText({
      aura: 225,
      auraGain: 25,
      streak: 3,
      stateLabel: "Performative Bot",
      score: 70,
      roast: "All that planning — the real work starts now.",
      appUrl: "https://lockin.example/",
    });
    expect(text).toContain("225 aura (+25 this session)");
    expect(text).toContain("3 streak");
    expect(text).toContain("Performative Bot");
    expect(text).toContain("70/100");
    expect(text).toContain("https://lockin.example/");
    expect(text).not.toContain("private task");
    expect(buildResultShareText({ aura: 0, auraGain: 0, streak: 0, stateLabel: "Bot", score: 0, roast: "x", appUrl: "u" })).not.toContain("+0");
  });

  it("challenge share includes code, score and URL only", () => {
    const text = buildChallengeShareText({
      code: "LOCK-AB12",
      score: 73,
      url: "https://lockin.example/?challenge=v1&code=LOCK-AB12&from=Zain&score=73&exp=123",
      from: "Zain",
    });
    expect(text).toContain("Zain locked in");
    expect(text).toContain("73/100");
    expect(text).toContain("LOCK-AB12");
    expect(text).toContain("challenge=v1");
    expect(text).not.toContain("Study");
  });

  it("builds safe encoded share URLs", () => {
    const text = "hello world & more";
    expect(whatsappShareUrl(text)).toBe(`https://wa.me/?text=${encodeURIComponent(text)}`);
    expect(xShareUrl(text)).toBe(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`);
    expect(linkedinShareUrl("https://lockin.example/")).toContain("linkedin.com/sharing/share-offsite/?url=");
  });
});
