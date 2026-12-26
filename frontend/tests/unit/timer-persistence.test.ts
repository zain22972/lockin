import { describe, expect, it } from "vitest";
import { loadTimer, saveTimer, type StorageLike } from "../../src/lib/storage";

function memStorage(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

describe("app-level Focus Timer persistence", () => {
  it("round-trips an active session so tab switches / reloads keep it", () => {
    const s = memStorage();
    const running = { phase: "running" as const, durationMs: 25 * 60000, remainingMs: 25 * 60000, endsAt: Date.now() + 60000, pausedAt: null, pauses: 1 };
    saveTimer(running, s);
    expect(loadTimer(s)).toEqual(running);
  });

  it("clears storage when the timer is idle or null", () => {
    const s = memStorage();
    saveTimer({ phase: "paused", durationMs: 1000, remainingMs: 500, endsAt: null, pausedAt: 1, pauses: 0 }, s);
    expect(s.map.size).toBe(1);
    saveTimer({ phase: "idle", durationMs: 1000, remainingMs: 1000, endsAt: null, pausedAt: null, pauses: 0 }, s);
    expect(s.map.size).toBe(0);
    saveTimer(null, s);
    expect(loadTimer(s)).toBeNull();
  });

  it("ignores corrupt or impossible payloads instead of crashing", () => {
    const s = memStorage();
    s.setItem("lockin_timer_v1", "{not json");
    expect(loadTimer(s)).toBeNull();
    s.setItem("lockin_timer_v1", JSON.stringify({ phase: "hyper", durationMs: 1000, remainingMs: 1 }));
    expect(loadTimer(s)).toBeNull();
    s.setItem("lockin_timer_v1", JSON.stringify({ phase: "running", durationMs: 0, remainingMs: 1 }));
    expect(loadTimer(s)).toBeNull();
  });
});
