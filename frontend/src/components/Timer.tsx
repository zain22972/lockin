import { useEffect, useRef, useState } from "react";
import { TIMER_PRESETS } from "../lib/config";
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
  type TimerPhase,
  type TimerState,
} from "../lib/timer";

export interface TimerStatus {
  started: boolean;
  running: boolean;
}

interface Props {
  /** Persisted preferred duration in minutes (comes from app settings). */
  initialMinutes: number;
  /** Called once when the countdown naturally reaches zero. */
  onComplete: () => void;
  /** Called when the user claims the reward before the countdown ends. */
  onEarlyDone: () => void;
  /** Fired every time the timer enters running (start or resume). */
  onStart?: () => void;
  /** Fired on every pause. */
  onPause?: () => void;
  /** Fired when an active (running/paused) timer is reset/discarded. */
  onAbandon?: () => void;
  onMinutesChange?: (minutes: number) => void;
  /** Fires only when started/running change, so the parent can watch for procrastination. */
  onStateChange?: (started: boolean, running: boolean) => void;
  onPhaseChange?: (phase: TimerPhase) => void;
  /** Optional imperative command from the Agentic Planner to set minutes and immediately start. */
  autoStartCommand?: { seq: number; minutes: number } | null;
  /** Mirrors phase + remaining time so the app-level mini timer header can show it on other tabs. */
  onSnapshot?: (snap: { phase: TimerPhase; remainingSec: number; totalSec: number }) => void;
  /** Remote pause/resume (e.g. from the mini timer header). */
  command?: { seq: number; kind: "toggle" } | null;
  /**
   * Controlled (app-level) timer state. When provided, the App owns the state machine so an
   * active session survives tab switches and reloads; the component just renders + edits it.
   */
  state?: TimerState;
  onTimerState?: (next: TimerState) => void;
}

const RING_RADIUS = 54;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const STATUS_TEXT: Record<TimerPhase, string> = {
  idle: "READY",
  running: "FOCUS MODE ON",
  paused: "PAUSED",
  completed: "LOCKED IN! 🔥",
};

export function FocusTimer({
  initialMinutes,
  onComplete,
  onEarlyDone,
  onStart,
  onPause,
  onAbandon,
  onMinutesChange,
  onStateChange,
  onPhaseChange,
  autoStartCommand,
  onSnapshot,
  command,
  state: controlledState,
  onTimerState,
}: Props) {
  const [localTimer, setLocalTimer] = useState<TimerState>(() => controlledState ?? createTimer(initialMinutes));
  const timer = controlledState ?? localTimer;
  const timerRef = useRef(timer);
  timerRef.current = timer;
  const setTimer = (updater: TimerState | ((prev: TimerState) => TimerState)) => {
    const next = typeof updater === "function" ? updater(timerRef.current) : updater;
    timerRef.current = next;
    if (onTimerState) onTimerState(next);
    else setLocalTimer(next);
  };
  const [minutes, setMinutes] = useState(() => Math.round(timer.durationMs / 60000) || initialMinutes);
  const [now, setNow] = useState(() => Date.now());
  const [custom, setCustom] = useState(String(initialMinutes));
  const [customError, setCustomError] = useState<string | null>(null);

  // Restored completed runs must not re-award on mount.
  const completedFiredRef = useRef(controlledState?.phase === "completed");
  const lastAutoSeqRef = useRef<number>(0);
  const phase = timer.phase;
  const running = phase === "running";
  const started = phase === "running" || phase === "paused" || phase === "completed";

  // Always call the latest parent callbacks without restarting the interval.
  const completeRef = useRef(onComplete);
  const earlyRef = useRef(onEarlyDone);
  const startRef = useRef(onStart);
  const pauseRef = useRef(onPause);
  const abandonRef = useRef(onAbandon);
  completeRef.current = onComplete;
  earlyRef.current = onEarlyDone;
  startRef.current = onStart;
  pauseRef.current = onPause;
  abandonRef.current = onAbandon;

  // Parent changed the saved duration (e.g. restored settings) while idle.
  useEffect(() => {
    if (phase !== "idle" || initialMinutes === minutes) return;
    setMinutes(initialMinutes);
    setCustom(String(initialMinutes));
    setTimer(createTimer(initialMinutes));
  }, [initialMinutes, minutes, phase]);

  // Agentic planner command: set recommended duration and start immediately.
  useEffect(() => {
    if (!autoStartCommand || autoStartCommand.seq === lastAutoSeqRef.current) return;
    lastAutoSeqRef.current = autoStartCommand.seq;
    const mins = Math.max(1, Math.min(180, Math.round(autoStartCommand.minutes)));
    const stamp = Date.now();
    completedFiredRef.current = false;
    setMinutes(mins);
    setCustom(String(mins));
    setCustomError(null);
    setNow(stamp);
    setTimer(startTimer(createTimer(mins), stamp));
    onMinutesChange?.(mins);
    startRef.current?.();
  }, [autoStartCommand, onMinutesChange]);

  // Wall-clock tick. Remaining time is always derived from timestamps, so throttled
  // background tabs catch up instantly instead of drifting.
  useEffect(() => {
    if (!running) return;
    const tick = () => {
      const stamp = Date.now();
      setNow(stamp);
      setTimer((prev) => (prev.phase === "running" ? tickTimer(prev, stamp) : prev));
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [running]);

  // Natural completion -> notify the parent exactly once per run.
  useEffect(() => {
    if (phase === "completed") {
      if (!completedFiredRef.current) {
        completedFiredRef.current = true;
        completeRef.current();
      }
      return;
    }
    completedFiredRef.current = false;
  }, [phase]);

  useEffect(() => {
    onStateChange?.(started, running);
  }, [started, running, onStateChange]);

  useEffect(() => {
    onPhaseChange?.(phase);
  }, [phase, onPhaseChange]);

  function chooseMinutes(next: number) {
    if (phase === "running" || phase === "paused") return;
    completedFiredRef.current = false;
    setMinutes(next);
    setCustom(String(next));
    setCustomError(null);
    setTimer(setTimerDuration(timer, next));
    onMinutesChange?.(next);
  }

  function applyCustom() {
    const parsed = validateCustomMinutes(custom);
    if (!parsed.ok) {
      setCustomError(parsed.error);
      return;
    }
    chooseMinutes(parsed.minutes);
  }

  function handlePrimary() {
    if (phase === "running") {
      const stamp = Date.now();
      setNow(stamp);
      setTimer((prev) => (prev.phase === "running" ? pauseTimer(prev, stamp) : prev));
      pauseRef.current?.();
      return;
    }
    if (phase === "completed") {
      completedFiredRef.current = false;
      setTimer((prev) => resetTimer(prev));
      setNow(Date.now());
      return;
    }
    const stamp = Date.now();
    setNow(stamp);
    setTimer((prev) => startTimer(prev, stamp));
    startRef.current?.();
  }

  function handleReset() {
    const wasActive = phase === "running" || phase === "paused";
    completedFiredRef.current = false;
    setTimer((prev) => resetTimer(prev));
    setNow(Date.now());
    setCustomError(null);
    if (wasActive) abandonRef.current?.();
  }

  function handleClaim() {
    if (phase === "running" || phase === "paused") {
      completedFiredRef.current = true; // early claim already rewarded this run
      earlyRef.current();
      setTimer((prev) => resetTimer(prev));
      setNow(Date.now());
    }
  }

  const remaining = remainingMsAt(timer, now);
  const progress = progressAt(timer, now);
  const dashOffset = RING_CIRCUMFERENCE * (1 - progress);
  const durationMinutes = minutesOf(timer);

  const primaryRef = useRef(handlePrimary);
  primaryRef.current = handlePrimary;
  // Commands issued before this mount were already handled by the App-level state.
  const lastCmdRef = useRef(command?.seq ?? 0);
  const remainingSec = Math.ceil(remaining / 1000);

  useEffect(() => {
    onSnapshot?.({ phase, remainingSec, totalSec: durationMinutes * 60 });
  }, [onSnapshot, phase, remainingSec, durationMinutes]);

  useEffect(() => {
    if (!command || command.seq === lastCmdRef.current) return;
    lastCmdRef.current = command.seq;
    if (command.kind === "toggle" && (phase === "running" || phase === "paused")) primaryRef.current();
  }, [command, phase]);
  const primaryLabel = running ? "⏸ PAUSE" : phase === "paused" ? "▶ RESUME" : phase === "completed" ? "✓ START ANOTHER" : "▶ START";
  const canClaim = phase === "running" || phase === "paused";
  const lockedDuration = phase === "running" || phase === "paused";

  return (
    <section
      id="focus-timer"
      tabIndex={-1}
      className={`timer-card timer-phase-${phase} ${running ? "timer-running" : ""} ${phase === "paused" ? "timer-paused" : ""}`}
      data-testid="timer-card"
      data-phase={phase}
    >
      <div className="timer-head">
        <span className="sticker-label">{durationMinutes} MIN LOCK IN</span>
        <span className={`timer-status ${phase === "completed" ? "done" : running ? "live" : phase === "paused" ? "paused" : ""}`}>
          {STATUS_TEXT[phase]}
        </span>
      </div>

      <div className="timer-face">
        <div className={`timer-aura timer-aura-${phase}`} aria-hidden="true">
          <span className="timer-particle tp1" />
          <span className="timer-particle tp2" />
          <span className="timer-particle tp3" />
          <span className="timer-particle tp4" />
        </div>
        <svg className="timer-ring" viewBox="0 0 128 128" aria-hidden="true">
          <circle className="timer-ring-track" cx="64" cy="64" r={RING_RADIUS} />
          <circle
            className="timer-ring-fill"
            cx="64"
            cy="64"
            r={RING_RADIUS}
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <div className="timer-clock" aria-live="polite" aria-atomic="true" data-testid="timer-clock">
          {formatTime(remaining)}
        </div>
      </div>

      <div
        className="timer-bar"
        role="progressbar"
        aria-label="Session progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
      >
        <div className="timer-bar-fill" style={{ transform: `scaleX(${progress})` }} />
      </div>

      <div className="timer-presets" role="group" aria-label="Timer presets">
        {TIMER_PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            className={`preset-btn ${durationMinutes === preset ? "active" : ""}`}
            aria-pressed={durationMinutes === preset}
            disabled={lockedDuration}
            onClick={() => chooseMinutes(preset)}
          >
            {preset}m
          </button>
        ))}
      </div>

      <div className="timer-custom">
        <label className="timer-custom-label" htmlFor="custom-timer-minutes">
          Custom minutes (1–180)
        </label>
        <div className="timer-custom-row">
          <input
            id="custom-timer-minutes"
            className="timer-custom-input"
            type="number"
            inputMode="numeric"
            min={1}
            max={180}
            step={1}
            value={custom}
            disabled={lockedDuration}
            onChange={(e) => {
              setCustom(e.target.value);
              setCustomError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyCustom();
              }
            }}
            aria-invalid={customError !== null}
            aria-describedby={customError ? "custom-timer-error" : undefined}
          />
          <button type="button" className="btn btn-ghost timer-set-btn" onClick={applyCustom} disabled={lockedDuration}>
            SET
          </button>
        </div>
        {customError && (
          <p className="timer-custom-error" id="custom-timer-error" role="alert">
            {customError}
          </p>
        )}
      </div>

      {phase === "paused" && (
        <div className="timer-warn" role="status">
          ⚠️ Paused? Classic performative focus. The timer waits — your excuses don't. Resume now.{" "}
          <span className="timer-pause-count">
            pause #{timer.pauses}
            {timer.pauses > 2 ? " · penalty -2" : " · free"}
          </span>
        </div>
      )}

      <div className="timer-btns">
        <button type="button" className={`btn ${running ? "btn-warn" : phase === "completed" ? "btn-gold" : "btn-neon"}`} onClick={handlePrimary}>
          {primaryLabel}
        </button>
        {phase !== "completed" && (
          <button type="button" className="btn btn-ghost" onClick={handleReset}>
            ↺ RESET
          </button>
        )}
        <button type="button" className="btn btn-gold" onClick={handleClaim} disabled={!canClaim}>
          ✓ DONE — CLAIM AURA
        </button>
      </div>
    </section>
  );
}

export default FocusTimer;
