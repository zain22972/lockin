import { useRef } from "react";
import type { CheckinCopy } from "../lib/checkins";
import { useDialogFocus } from "../lib/useDialogFocus";

interface Props {
  open: boolean;
  copy: CheckinCopy["checkin"];
  onAnswer: (started: boolean) => void;
  onLater: () => void;
}

/** "Have you started?" check-in dialog. Closing without answering counts as ignoring it. */
export function CheckinDialog({ open, copy, onAnswer, onLater }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  useDialogFocus(open, panelRef, onLater);
  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onLater();
      }}
    >
      <div
        ref={panelRef}
        className="dialog checkin-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkin-title"
        tabIndex={-1}
        data-testid="checkin-dialog"
      >
        <div className="dialog-top">
          <span className="dialog-emoji" aria-hidden="true">
            ⏰
          </span>
          <span className="dialog-kicker">CHECK-IN</span>
        </div>
        <h2 className="dialog-title" id="checkin-title">
          {copy.title}
        </h2>
        <p className="dialog-body">{copy.body}</p>
        <div className="dialog-actions checkin-actions">
          <button type="button" className="btn btn-neon" onClick={() => onAnswer(true)}>
            {copy.yes}
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => onAnswer(false)}>
            {copy.no}
          </button>
        </div>
        <button type="button" className="dialog-later" onClick={onLater}>
          Remind me later — ignoring for 2 min costs 3 momentum
        </button>
      </div>
    </div>
  );
}
