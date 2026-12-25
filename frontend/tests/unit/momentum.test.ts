import { describe, expect, it } from "vitest";
import { MOMENTUM_CONFIG } from "../../src/lib/config";
import {
  applyMomentumEvent,
  createMomentum,
  momentumHistory,
  nextMood,
  resolveMomentum,
  type MomentumState,
} from "../../src/lib/momentum";

const MIN = 60 * 1000;
const T0 = 1_700_000_000_000;
const GRACE = MOMENTUM_CONFIG.graceMs;

function event(state: MomentumState, type: Parameters<typeof applyMomentumEvent>[1]["type"], at: number) {
  return applyMomentumEvent(state, { type, at });
}

/** Abandon and let the 2-minute grace expire: guaranteed delta of -8. */
function penalizeAbandon(state: MomentumState, at: number): MomentumState {
  const pending = event(state, "abandon", at);
  return resolveMomentum(pending, at + GRACE + 1);
}

describe("momentum scoring", () => {
  it("starts at 60 in the performative mood", () => {
    const m = createMomentum();
    expect(m.score).toBe(MOMENTUM_CONFIG.start);
    expect(m.score).toBe(60);
    expect(m.mood).toBe("mid");
    expect(m.pending).toEqual([]);
    expect(m.eventLog).toEqual([]);
  });

  it("applies the configured positive deltas", () => {
    let m = createMomentum();
    m = event(m, "timer_done", T0);
    expect(m.score).toBe(70);
    m = event(m, "task_checked", T0 + 1);
    expect(m.score).toBe(75);
    m = event(m, "teach_back_pass", T0 + 2);
    expect(m.score).toBe(85);
    m = event(m, "checkin_answered", T0 + 3);
    expect(m.score).toBe(88);
    expect(m.eventLog.map((e) => e.delta)).toEqual([10, 5, 10, 3]);
    expect(m.seq).toBe(4);
  });

  it("clamps at 0 and 100", () => {
    let high = createMomentum();
    for (let i = 0; i < 10; i++) high = event(high, "timer_done", T0 + i);
    expect(high.score).toBe(100);
    expect(high.eventLog[high.eventLog.length - 1].delta).toBe(0);

    let low: MomentumState = { ...createMomentum(), score: 4 };
    low = event(low, "task_checked", T0); // -? no, +5 -> 9
    expect(low.score).toBe(9);
    low = event(low, "pause", T0 + 1); // free
    expect(low.score).toBe(9);
    low = event(low, "pause", T0 + 2); // free
    low = event(low, "pause", T0 + 3); // -2
    expect(low.score).toBe(7);
  });

  it("charges -2 only for pauses beyond the second in a run", () => {
    let m = createMomentum();
    m = event(m, "pause", T0);
    expect(m.score).toBe(60);
    m = event(m, "pause", T0 + 1);
    expect(m.score).toBe(60);
    m = event(m, "pause", T0 + 2);
    expect(m.score).toBe(58);
    m = event(m, "pause", T0 + 3);
    expect(m.score).toBe(56);
    expect(m.pauses).toBe(4);
    // Finishing a timer resets the run's pause counter.
    m = event(m, "timer_done", T0 + 100);
    expect(m.pauses).toBe(0);
    m = event(m, "pause", T0 + 200);
    expect(m.score).toBe(66); // 56 + 10, pause is free again
  });
});

describe("grace periods and pending penalties", () => {
  it("applies abandon -8 only after the 2-minute grace expires", () => {
    const m = event(createMomentum(), "abandon", T0);
    expect(m.score).toBe(60);
    expect(m.pending).toHaveLength(1);
    expect(m.pending[0].kind).toBe("abandon");

    expect(resolveMomentum(m, T0 + GRACE).score).toBe(60); // not yet
    const resolved = resolveMomentum(m, T0 + GRACE + 1);
    expect(resolved.score).toBe(52);
    expect(resolved.pending).toEqual([]);
    expect(resolved.eventLog.at(-1)?.delta).toBe(-8);
  });

  it("cancels a pending abandon when the timer starts again within grace", () => {
    let m = event(createMomentum(), "abandon", T0);
    m = event(m, "timer_started", T0 + 30_000);
    expect(m.pending).toEqual([]);
    expect(resolveMomentum(m, T0 + GRACE + 1).score).toBe(60);
  });

  it("does not stack duplicate pending abandon or ignore penalties", () => {
    let m = event(createMomentum(), "abandon", T0);
    m = event(m, "abandon", T0 + 10_000);
    expect(m.pending).toHaveLength(1);
    m = event(m, "checkin_ignored", T0);
    m = event(m, "checkin_ignored", T0 + 10_000);
    expect(m.pending.filter((p) => p.kind === "checkin_ignored")).toHaveLength(1);
  });

  it("applies ignored check-in -3 after grace, and answering cancels it", () => {
    const ignored = event(createMomentum(), "checkin_ignored", T0);
    expect(ignored.score).toBe(60);
    expect(resolveMomentum(ignored, T0 + GRACE + 1).score).toBe(57);

    let answered = event(createMomentum(), "checkin_ignored", T0);
    answered = event(answered, "checkin_answered", T0 + 60_000);
    expect(answered.score).toBe(63); // +3 and the pending penalty is gone
    expect(answered.pending).toEqual([]);
    expect(resolveMomentum(answered, T0 + GRACE + 1).score).toBe(63);
  });

  it("timer_done clears a pending abandon penalty", () => {
    let m = event(createMomentum(), "abandon", T0);
    m = event(m, "timer_done", T0 + 10_000);
    expect(m.score).toBe(70);
    expect(m.pending).toEqual([]);
    expect(resolveMomentum(m, T0 + GRACE + 1).score).toBe(70);
  });
});

describe("mood hysteresis", () => {
  it("requires 72 to enter good from mid but only < 64 to leave it", () => {
    expect(nextMood("mid", 71)).toBe("mid");
    expect(nextMood("mid", 72)).toBe("good");
    expect(nextMood("good", 70)).toBe("good");
    expect(nextMood("good", 64)).toBe("good");
    expect(nextMood("good", 63)).toBe("mid");
  });

  it("requires < 28 to enter bad from mid and >= 36 to leave it", () => {
    expect(nextMood("mid", 28)).toBe("mid");
    expect(nextMood("mid", 27)).toBe("bad");
    expect(nextMood("bad", 35)).toBe("bad");
    expect(nextMood("bad", 36)).toBe("mid");
    expect(nextMood("bad", 72)).toBe("good");
  });

  it("keeps the mood sticky across small swings", () => {
    let m = event(createMomentum(), "timer_done", T0); // 70 from mid -> still mid
    expect(m.mood).toBe("mid");
    m = event(m, "task_checked", T0 + 1); // 75 -> good
    expect(m.mood).toBe("good");
    m = event(m, "checkin_answered", T0 + 2); // 78 stays good
    expect(m.mood).toBe("good");
  });
});

describe("recovery bonus after a slump", () => {
  function intoSlump(): MomentumState {
    let m = createMomentum();
    let t = T0;
    for (let i = 0; i < 4; i++) {
      m = penalizeAbandon(m, t);
      t += 10 * MIN;
    }
    return m; // 60 - 32 = 28
  }

  it("awards the bonus once after rising 15 from the slump minimum", () => {
    let m = intoSlump();
    expect(m.score).toBe(28);
    expect(m.slumpMin).toBe(28);
    expect(m.mood).toBe("mid"); // hysteresis: bad starts below 28; slump band starts below 30

    m = event(m, "teach_back_pass", T0 + 100 * MIN); // 38, +10 from min -> no bonus yet
    expect(m.score).toBe(38);
    expect(m.recoveryAwarded).toBe(false);

    m = event(m, "task_checked", T0 + 101 * MIN); // 43, +15 from min -> +5 bonus
    expect(m.score).toBe(48);
    expect(m.recoveryAwarded).toBe(true);
    expect(m.slumpMin).toBeNull();
    expect(m.lastReason).toContain("recovery bonus");

    // No chained bonus on the next gain.
    m = event(m, "task_checked", T0 + 102 * MIN);
    expect(m.score).toBe(53);
    expect(m.eventLog.at(-1)?.delta).toBe(5);
  });

  it("does not award a recovery bonus when you just started above the slump band", () => {
    let m = createMomentum();
    m = event(m, "teach_back_pass", T0); // 70
    m = event(m, "teach_back_pass", T0 + 1); // 80
    expect(m.recoveryAwarded).toBe(false);
    expect(m.score).toBe(80);
  });
});

describe("history and caps", () => {
  it("exposes the newest events first and caps the log", () => {
    let m = createMomentum();
    for (let i = 0; i < MOMENTUM_CONFIG.eventLogCap + 10; i++) {
      m = event(m, "task_checked", T0 + i);
    }
    expect(m.eventLog).toHaveLength(MOMENTUM_CONFIG.eventLogCap);
    const history = momentumHistory(m, 3);
    expect(history).toHaveLength(3);
    expect(history[0].at).toBeGreaterThan(history[1].at);
    expect(history[1].at).toBeGreaterThan(history[2].at);
  });

  it("is immutable: applying an event does not mutate the input state", () => {
    const before = createMomentum();
    const snapshot = JSON.stringify(before);
    const after = event(before, "timer_done", T0);
    expect(JSON.stringify(before)).toBe(snapshot);
    expect(after).not.toBe(before);
  });
});
