/**
 * Momentum score (0-100) — pure, deterministic, config-driven.
 *
 * Start 60. timer done +10, task checked +5, Teach Back pass +10, check-in answered +3.
 * Third+ pause -2 (first two free). Abandon -8 and ignored check-in -3 only after a
 * 2-minute grace period; resuming the timer or answering the check-in cancels them.
 * Hysteresis between mood tiers, and a one-off recovery bonus after a slump.
 */
import { MOMENTUM_CONFIG } from "./config";
import type { Tier } from "../types";

export type MomentumEventType =
  | "timer_done"
  | "task_checked"
  | "teach_back_pass"
  | "checkin_answered"
  | "pause"
  | "abandon"
  | "checkin_ignored"
  | "timer_started"
  | "timer_reset";

export interface MomentumEvent {
  id: number;
  type: MomentumEventType;
  at: number;
  delta: number;
  note?: string;
}

export interface PendingPenalty {
  id: number;
  kind: "abandon" | "checkin_ignored";
  at: number;
  amount: number;
}

export interface MomentumState {
  score: number;
  mood: Tier;
  /** Lowest score reached during the current slump, or null when not slumping. */
  slumpMin: number | null;
  recoveryAwarded: boolean;
  pauses: number;
  pending: PendingPenalty[];
  eventLog: MomentumEvent[];
  seq: number;
  lastReason: string;
  lastChange: number;
}

export interface MomentumEventInput {
  type: MomentumEventType;
  at: number;
  note?: string;
}

const { deltas, freePauses, graceMs, mood: MOOD, recovery, min: MIN, max: MAX, eventLogCap } = MOMENTUM_CONFIG;

export function createMomentum(): MomentumState {
  return {
    score: MOMENTUM_CONFIG.start,
    mood: MOOD.initial,
    slumpMin: null,
    recoveryAwarded: false,
    pauses: 0,
    pending: [],
    eventLog: [],
    seq: 0,
    lastReason: "start",
    lastChange: 0,
  };
}

function clamp(score: number): number {
  return Math.max(MIN, Math.min(MAX, score));
}

/** Hysteresis: moving into a tier needs a higher (or lower) score than staying in it. */
export function nextMood(current: Tier, score: number): Tier {
  if (current === "mid") {
    if (score >= MOOD.goodEnter) return "good";
    if (score < MOOD.badEnter) return "bad";
    return "mid";
  }
  if (current === "good") return score < MOOD.goodExit ? (score < MOOD.badExit ? "bad" : "mid") : "good";
  // current === "bad"
  if (score >= MOOD.goodEnter) return "good";
  if (score >= MOOD.badExit) return "mid";
  return "bad";
}

export function moodForScore(score: number, current: Tier = MOOD.initial): Tier {
  return nextMood(current, score);
}

/** Apply a raw delta with clamping, event log and recovery-bonus handling. */
function applyDelta(
  state: MomentumState,
  delta: number,
  meta: { type: MomentumEvent["type"]; at: number; note?: string },
): MomentumState {
  const before = state.score;
  const score = clamp(before + delta);
  const actual = score - before;

  let slumpMin = state.slumpMin;
  let recoveryAwarded = state.recoveryAwarded;
  let bonus = 0;
  let bonusNote = "";

  if (slumpMin === null && score < recovery.slumpBelow) {
    // Entering a fresh slump: the recovery bonus is available again once.
    slumpMin = score;
    recoveryAwarded = false;
  } else if (slumpMin !== null && score < slumpMin) {
    slumpMin = score;
  }
  if (slumpMin !== null && !recoveryAwarded && score - slumpMin >= recovery.rise) {
    // One recovery bonus per slump; doesn't chain into another bonus.
    bonus = recovery.bonus;
    recoveryAwarded = true;
    bonusNote = `recovery bonus after slump from ${slumpMin}`;
    slumpMin = null;
  }

  const finalScore = clamp(score + bonus);
  const totalChange = finalScore - before;
  const entry: MomentumEvent = {
    id: state.seq + 1,
    type: meta.type,
    at: meta.at,
    delta: totalChange,
    note: bonusNote || meta.note,
  };
  const eventLog = [...state.eventLog, entry].slice(-eventLogCap);

  return {
    ...state,
    score: finalScore,
    mood: nextMood(state.mood, finalScore),
    slumpMin,
    recoveryAwarded,
    eventLog,
    seq: entry.id,
    lastReason: bonusNote || meta.note || meta.type,
    lastChange: totalChange,
  };
}

/** Apply a discrete momentum event at `at`. Never mutates the input state. */
export function applyMomentumEvent(state: MomentumState, input: MomentumEventInput): MomentumState {
  const { type, at, note } = input;
  switch (type) {
    case "timer_done": {
      // Finishing a session resets the pause counter and clears pending abandon penalties.
      const cleaned: MomentumState = {
        ...state,
        pauses: 0,
        pending: state.pending.filter((p) => p.kind !== "abandon"),
      };
      return applyDelta(cleaned, deltas.timer_done, { type, at, note: note ?? "timer done" });
    }
    case "task_checked":
      return applyDelta(state, deltas.task_checked, { type, at, note: note ?? "task checked" });
    case "teach_back_pass":
      return applyDelta(state, deltas.teach_back_pass, { type, at, note: note ?? "Teach Back passed" });
    case "checkin_answered": {
      const cleaned: MomentumState = {
        ...state,
        pending: state.pending.filter((p) => p.kind !== "checkin_ignored"),
      };
      return applyDelta(cleaned, deltas.checkin_answered, { type, at, note: note ?? "check-in answered" });
    }
    case "pause": {
      const pauses = state.pauses + 1;
      if (pauses <= freePauses) {
        return { ...state, pauses, lastReason: `pause ${pauses} (free)`, lastChange: 0 };
      }
      return applyDelta({ ...state, pauses }, deltas.pause_penalty, {
        type,
        at,
        note: `pause ${pauses}`,
      });
    }
    case "abandon": {
      // Pending until grace elapses; a timer_started within grace cancels it.
      if (state.pending.some((p) => p.kind === "abandon")) {
        return { ...state, lastChange: 0, lastReason: "abandon already pending" };
      }
      const pending: PendingPenalty = { id: state.seq + 1, kind: "abandon", at, amount: deltas.abandon };
      return {
        ...state,
        seq: state.seq + 1,
        pending: [...state.pending, pending],
        lastReason: "abandon pending (2-min grace)",
        lastChange: 0,
      };
    }
    case "checkin_ignored": {
      if (state.pending.some((p) => p.kind === "checkin_ignored")) {
        return { ...state, lastChange: 0, lastReason: "check-in penalty already pending" };
      }
      const pending: PendingPenalty = { id: state.seq + 1, kind: "checkin_ignored", at, amount: deltas.checkin_ignored };
      return {
        ...state,
        seq: state.seq + 1,
        pending: [...state.pending, pending],
        lastReason: "ignored check-in pending (2-min grace)",
        lastChange: 0,
      };
    }
    case "timer_started": {
      // Resuming within grace cancels the pending abandon.
      if (!state.pending.some((p) => p.kind === "abandon")) {
        return { ...state, lastChange: 0 };
      }
      return {
        ...state,
        pending: state.pending.filter((p) => p.kind !== "abandon"),
        lastReason: "abandon cancelled within grace",
        lastChange: 0,
      };
    }
    case "timer_reset": {
      // Explicit reset after leaving a run: pause counter resets; abandon handled via its own event.
      return { ...state, pauses: 0 };
    }
    default:
      return state;
  }
}

/** Apply pending penalties whose 2-minute grace period has fully elapsed. */
export function resolveMomentum(state: MomentumState, now: number): MomentumState {
  if (state.pending.length === 0) return state;
  let next = state;
  const expired = state.pending.filter((p) => now - p.at > graceMs);
  if (expired.length === 0) return state;
  const stillPending = state.pending.filter((p) => now - p.at <= graceMs);
  next = { ...next, pending: stillPending };
  for (const p of expired) {
    next = applyDelta(next, p.amount, {
      type: p.kind === "abandon" ? "abandon" : "checkin_ignored",
      at: p.at,
      note: p.kind === "abandon" ? "abandoned (grace elapsed)" : "ignored check-in (grace elapsed)",
    });
  }
  return next;
}

/** Human-readable breakdown for the stats panel. */
export function momentumHistory(state: MomentumState, limit = 8): MomentumEvent[] {
  return state.eventLog.slice(-limit).reverse();
}
