import type { FocusTarget } from "../lib/config";
import type { Reminder } from "../lib/notifications";

export interface ActiveRoastToast extends Reminder {
  id: number;
  /** Where the CTA deep-links: timer (default), task input, Teach Back or check-in. */
  action?: "timer" | FocusTarget;
}

interface Props {
  reminder: ActiveRoastToast;
  onClose: () => void;
  onLockIn: () => void;
}

/** Zomato-style promo card: brand mark, bold title, short body, one clear CTA. */
export function RoastToast({ reminder, onClose, onLockIn }: Props) {
  return (
    <div
      className={`roast-toast tier-${reminder.tier} tone-${reminder.tone}`}
      role="alert"
      aria-live="assertive"
      aria-atomic="true"
    >
      <div className="roast-toast-top">
        <div className="roast-toast-app">
          <span className="roast-toast-mark" aria-hidden="true">
            🔒
          </span>
          <span className="roast-toast-brand">LOCK IN</span>
          <span className="roast-toast-when">now</span>
        </div>
        <span className={`tone-chip tone-${reminder.tone}`}>{reminder.tone.toUpperCase()}</span>
        <button className="roast-toast-close" onClick={onClose} aria-label="Dismiss roast reminder">
          ✕
        </button>
      </div>

      <div className="roast-toast-title">{reminder.title}</div>
      <div className="roast-toast-body">{reminder.body}</div>

      <div className="roast-toast-actions">
        <button className="roast-toast-cta" onClick={onLockIn}>
          LOCK IN NOW →
        </button>
        <span className="roast-toast-state">{reminder.stateLabel}</span>
      </div>

      <div className="roast-toast-progress" aria-hidden="true" />
    </div>
  );
}
