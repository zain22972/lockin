import { useEffect, useRef } from "react";
import type { TimerPhase } from "../lib/timer";

export interface TimerSnapshot {
  phase: TimerPhase;
  /** Whole seconds remaining in the current run. */
  remainingSec: number;
  /** Total seconds for the run (for the progress bar). */
  totalSec: number;
}

interface Props {
  snap: TimerSnapshot | null;
  visible: boolean;
  onOpen: () => void;
  onTogglePause: () => void;
}

function fmt(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(r).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/**
 * App-level persistent mini timer header. The FocusTimer stays mounted on the Lock In tab;
 * this strip mirrors its state on every other tab so focus sessions never "disappear".
 */
export function MiniTimer({ snap, visible, onOpen, onTogglePause }: Props) {
  const active = Boolean(snap && visible && (snap.phase === "running" || snap.phase === "paused"));
  const ref = useRef<HTMLDivElement | null>(null);

  // Publish height so the sticky tab rail docks right below the top bar + mini timer.
  useEffect(() => {
    const root = document.documentElement;
    if (!active) {
      delete root.dataset.miniTimer;
      return;
    }
    root.dataset.miniTimer = "on";
    const el = ref.current;
    const publish = () => root.style.setProperty("--mini-h", `${Math.round(el?.getBoundingClientRect().height ?? 56)}px`);
    publish();
    const ro = el ? new ResizeObserver(publish) : null;
    if (el && ro) ro.observe(el);
    return () => {
      ro?.disconnect();
      delete root.dataset.miniTimer;
    };
  }, [active]);

  if (!active || !snap) return null;
  const pct = snap.totalSec > 0 ? Math.min(100, Math.max(0, (1 - snap.remainingSec / snap.totalSec) * 100)) : 0;
  const running = snap.phase === "running";
  return (
    <div
      className={`mini-timer ${running ? "is-running" : "is-paused"}`}
      ref={ref}
      role="status"
      aria-live="polite"
      data-testid="mini-timer"
      data-phase={snap.phase}
    >
      <button type="button" className="mini-timer-main" onClick={onOpen} aria-label="Back to Focus Timer">
        <span className="mini-timer-icon" aria-hidden="true">
          {running ? "⏱" : "⏸"}
        </span>
        <span className="mini-timer-clock" data-testid="mini-timer-clock">
          {fmt(snap.remainingSec)}
        </span>
        <span className="mini-timer-label">{running ? "LOCKED IN — FOCUS MODE" : "PAUSED — RESUME NOW"}</span>
      </button>
      <button
        type="button"
        className="mini-timer-toggle"
        onClick={onTogglePause}
        aria-label={running ? "Pause focus timer" : "Resume focus timer"}
        data-testid="mini-timer-toggle"
      >
        {running ? "⏸" : "▶"}
      </button>
      <div className="mini-timer-bar" aria-hidden="true">
        <div className="mini-timer-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
