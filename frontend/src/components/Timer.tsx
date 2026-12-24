import { useEffect, useState } from "react";

const TOTAL = 25 * 60;

export interface TimerStatus {
  started: boolean;
  running: boolean;
}

interface Props {
  onDone: () => void;
  /** Fires only when started/running change, so the parent can watch for procrastination. */
  onStateChange?: (started: boolean, running: boolean) => void;
}

export function FocusTimer({ onDone, onStateChange }: Props) {
  const [remaining, setRemaining] = useState(TOTAL);
  const [running, setRunning] = useState(false);
  const [started, setStarted] = useState(false);
  const [pausedWarn, setPausedWarn] = useState(false);

  useEffect(() => {
    onStateChange?.(started, running);
  }, [started, running, onStateChange]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          setRunning(false);
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");
  const pct = Math.round(((TOTAL - remaining) / TOTAL) * 100);

  function start() {
    setRunning(true);
    setStarted(true);
    setPausedWarn(false);
  }

  function pause() {
    if (!running) return;
    setRunning(false);
    setPausedWarn(true);
  }

  function reset() {
    setRunning(false);
    setStarted(false);
    setPausedWarn(false);
    setRemaining(TOTAL);
  }

  function finish() {
    onDone();
    reset();
  }

  return (
    <section id="focus-timer" className={`timer-card ${running ? "timer-running" : ""}`}>
      <div className="timer-head">
        <span className="sticker-label">25 MIN LOCK IN</span>
        <span className={`timer-status ${remaining === 0 ? "done" : running ? "live" : ""}`}>
          {remaining === 0 ? "LOCKED IN! 🔥" : running ? "FOCUS MODE ON" : started ? "PAUSED" : "READY"}
        </span>
      </div>

      <div className="timer-clock" aria-live="polite">
        {mm}:{ss}
      </div>

      <div className="timer-bar">
        <div className="timer-bar-fill" style={{ width: `${pct}%` }} />
      </div>

      {pausedWarn && (
        <div className="timer-warn">
          ⚠️ Paused? Classic performative focus. The timer waits — your excuses don't. Resume now.
        </div>
      )}

      <div className="timer-btns">
        {!running ? (
          <button className="btn btn-neon" onClick={start} disabled={remaining === 0}>
            {started ? "▶ RESUME" : "▶ START"}
          </button>
        ) : (
          <button className="btn btn-warn" onClick={pause}>
            ⏸ PAUSE
          </button>
        )}
        <button className="btn btn-ghost" onClick={reset}>
          ↺ RESET
        </button>
        <button className="btn btn-gold" onClick={finish} disabled={!started && remaining === TOTAL}>
          ✓ DONE — CLAIM AURA
        </button>
      </div>
    </section>
  );
}
