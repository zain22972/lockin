import { describe, expect, it } from "vitest";
import {
  createTimer,
  formatTime,
  minutesOf,
  pauseTimer,
  progressAt,
  remainingMsAt,
  resetTimer,
  setTimerDuration,
  startTimer,
  tickTimer,
  validateCustomMinutes,
} from "../../src/lib/timer";

const MIN = 60 * 1000;
const T0 = 1_700_000_000_000;

describe("custom minutes validation", () => {
  it("accepts whole minutes between 1 and 180", () => {
    expect(validateCustomMinutes("1")).toEqual({ ok: true, minutes: 1 });
    expect(validateCustomMinutes("45")).toEqual({ ok: true, minutes: 45 });
    expect(validateCustomMinutes(180)).toEqual({ ok: true, minutes: 180 });
    expect(validateCustomMinutes(" 90 ")).toEqual({ ok: true, minutes: 90 });
  });

  it("rejects empty, fractional, out-of-range and non-numeric input", () => {
    for (const bad of ["", "0", "181", "-5", "1.5", "abc", "2e3", 0, 181, "  "]) {
      expect(validateCustomMinutes(bad).ok, `input ${JSON.stringify(bad)}`).toBe(false);
    }
  });
});

describe("timer state machine", () => {
  it("creates an idle 25-minute timer by default", () => {
    const t = createTimer();
    expect(t.phase).toBe("idle");
    expect(t.durationMs).toBe(25 * MIN);
    expect(t.remainingMs).toBe(25 * MIN);
    expect(minutesOf(t)).toBe(25);
    expect(progressAt(t, T0)).toBe(0);
  });

  it("walks idle -> running -> paused -> running -> completed", () => {
    let t = createTimer(5);
    expect(tickTimer(t, T0)).toBe(t); // idle tick is a no-op
    t = startTimer(t, T0);
    expect(t.phase).toBe("running");
    expect(t.endsAt).toBe(T0 + 5 * MIN);

    // 2 minutes in
    t = tickTimer(t, T0 + 2 * MIN);
    expect(t.phase).toBe("running");
    expect(remainingMsAt(t, T0 + 2 * MIN)).toBe(3 * MIN);
    expect(progressAt(t, T0 + 2 * MIN)).toBeCloseTo(0.4, 5);

    t = pauseTimer(t, T0 + 2 * MIN);
    expect(t.phase).toBe("paused");
    expect(t.pauses).toBe(1);
    expect(t.remainingMs).toBe(3 * MIN);
    expect(t.endsAt).toBeNull();
    // Time keeps passing while paused; remaining stays frozen.
    expect(remainingMsAt(t, T0 + 20 * MIN)).toBe(3 * MIN);

    t = startTimer(t, T0 + 10 * MIN);
    expect(t.phase).toBe("running");
    expect(t.endsAt).toBe(T0 + 13 * MIN);
    expect(t.pauses).toBe(1); // resume keeps the run's pause count

    t = tickTimer(t, T0 + 12 * MIN + 59_000);
    expect(t.phase).toBe("running");

    t = tickTimer(t, T0 + 13 * MIN);
    expect(t.phase).toBe("completed");
    expect(t.remainingMs).toBe(0);
    expect(t.endsAt).toBeNull();
    expect(progressAt(t, T0 + 13 * MIN)).toBe(1);
    expect(remainingMsAt(t, T0 + 99 * MIN)).toBe(0);
    expect(formatTime(remainingMsAt(t, T0 + 13 * MIN))).toBe("00:00");
  });

  it("derives remaining time from timestamps so throttled ticks never drift", () => {
    let t = startTimer(createTimer(10), T0);
    // Suppose the tab slept for 37 seconds between ticks: only one tick call happens.
    t = tickTimer(t, T0 + 10_000);
    expect(remainingMsAt(t, T0 + 47_000)).toBe(10 * MIN - 47_000);
    // Jumping past the end completes immediately regardless of missed ticks.
    expect(tickTimer(t, T0 + 10 * MIN + 5_000).phase).toBe("completed");
  });

  it("keeps pause counting across pause/resume for the penalty rule", () => {
    let t = startTimer(createTimer(15), T0);
    t = pauseTimer(t, T0 + 1000);
    t = startTimer(t, T0 + 2000);
    t = pauseTimer(t, T0 + 3000);
    t = startTimer(t, T0 + 4000);
    t = pauseTimer(t, T0 + 5000);
    expect(t.pauses).toBe(3);
    // Already-completed edge: pause after the deadline finishes the timer instead.
    const done = pauseTimer(startTimer(createTimer(1), T0), T0 + MIN);
    expect(done.phase).toBe("completed");
  });

  it("only allows duration changes while idle, and reset returns the same duration to idle", () => {
    let t = setTimerDuration(createTimer(25), 45);
    expect(t.phase).toBe("idle");
    expect(minutesOf(t)).toBe(45);

    t = startTimer(t, T0);
    expect(setTimerDuration(t, 5)).toBe(t); // locked while running
    t = pauseTimer(t, T0 + 1000);
    expect(setTimerDuration(t, 5)).toBe(t); // locked while paused

    const reset = resetTimer(t);
    expect(reset.phase).toBe("idle");
    expect(minutesOf(reset)).toBe(45);
    expect(reset.pauses).toBe(0);
    expect(reset.remainingMs).toBe(45 * MIN);
  });

  it("formats mm:ss and rounds partial seconds up", () => {
    expect(formatTime(25 * MIN)).toBe("25:00");
    expect(formatTime(59_001)).toBe("01:00");
    expect(formatTime(59_000)).toBe("00:59");
    expect(formatTime(0)).toBe("00:00");
    expect(formatTime(-50)).toBe("00:00");
  });
});
