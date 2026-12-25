/**
 * Focus timer as an explicit state machine driven by wall-clock timestamps.
 * Phases: idle -> running -> paused -> running ... -> completed; reset -> idle.
 * Remaining time is always derived from timestamps so background tabs don't drift.
 */
import { CUSTOM_TIMER_MAX, CUSTOM_TIMER_MIN, DEFAULT_TIMER_MINUTES } from "./config";

export type TimerPhase = "idle" | "running" | "paused" | "completed";

export interface TimerState {
  phase: TimerPhase;
  durationMs: number;
  /** Remaining at pausedAt (paused) / 0 (completed) / durationMs (idle). */
  remainingMs: number;
  endsAt: number | null;
  pausedAt: number | null;
  /** Count of pauses in the current run (drives the pause penalty). */
  pauses: number;
}

export type CustomMinutesResult = { ok: true; minutes: number } | { ok: false; error: string };

const MINUTE_MS = 60 * 1000;

export function validateCustomMinutes(input: string | number): CustomMinutesResult {
  const raw = typeof input === "number" ? String(input) : input.trim();
  if (!/^\d+$/.test(raw)) return { ok: false, error: "Enter a whole number of minutes." };
  const minutes = Number(raw);
  if (minutes < CUSTOM_TIMER_MIN || minutes > CUSTOM_TIMER_MAX) {
    return { ok: false, error: `Minutes must be between ${CUSTOM_TIMER_MIN} and ${CUSTOM_TIMER_MAX}.` };
  }
  return { ok: true, minutes };
}

export function createTimer(minutes: number = DEFAULT_TIMER_MINUTES): TimerState {
  const safe = Number.isFinite(minutes)
    ? Math.min(CUSTOM_TIMER_MAX, Math.max(CUSTOM_TIMER_MIN, Math.round(minutes)))
    : DEFAULT_TIMER_MINUTES;
  return { phase: "idle", durationMs: safe * MINUTE_MS, remainingMs: safe * MINUTE_MS, endsAt: null, pausedAt: null, pauses: 0 };
}

/** Change the duration; only allowed while idle (a completed timer resets first). */
export function setTimerDuration(state: TimerState, minutes: number): TimerState {
  if (state.phase === "running" || state.phase === "paused") return state;
  return createTimer(minutes);
}

export function startTimer(state: TimerState, now: number): TimerState {
  if (state.phase === "running") return state;
  if (state.phase === "completed") return state;
  const base = state.phase === "paused" ? state.remainingMs : state.durationMs;
  if (state.phase === "paused") {
    return { ...state, phase: "running", endsAt: now + base, pausedAt: null };
  }
  return { ...state, phase: "running", remainingMs: base, endsAt: now + base, pausedAt: null, pauses: 0 };
}

export function pauseTimer(state: TimerState, now: number): TimerState {
  if (state.phase !== "running" || state.endsAt === null) return state;
  const left = state.endsAt - now;
  if (left <= 0) return { ...state, phase: "completed", remainingMs: 0, endsAt: null, pausedAt: null };
  return { ...state, phase: "paused", remainingMs: Math.min(state.durationMs, left), endsAt: null, pausedAt: now, pauses: state.pauses + 1 };
}

export function resetTimer(state: TimerState): TimerState {
  return createTimer(state.durationMs / MINUTE_MS);
}

export function tickTimer(state: TimerState, now: number): TimerState {
  if (state.phase !== "running" || state.endsAt === null) return state;
  if (now >= state.endsAt) return { ...state, phase: "completed", remainingMs: 0, endsAt: null, pausedAt: null };
  return state;
}

export function remainingMsAt(state: TimerState, now: number): number {
  if (state.phase === "running" && state.endsAt !== null) return Math.max(0, Math.min(state.durationMs, state.endsAt - now));
  if (state.phase === "idle") return state.durationMs;
  return Math.max(0, state.remainingMs);
}

/** 0 at start, 1 when completed. */
export function progressAt(state: TimerState, now: number): number {
  if (state.phase === "completed") return 1;
  if (state.durationMs <= 0) return 1;
  return Math.min(1, Math.max(0, 1 - remainingMsAt(state, now) / state.durationMs));
}

export function formatTime(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const mm = String(Math.floor(total / 60)).padStart(2, "0");
  const ss = String(total % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export function minutesOf(state: TimerState): number {
  return Math.round(state.durationMs / MINUTE_MS);
}
