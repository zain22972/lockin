import { useEffect, useRef, useState, type FormEvent } from "react";
import { gradeTeachBack, type CheckinCopy } from "../lib/checkins";
import { useDialogFocus } from "../lib/useDialogFocus";

interface Props {
  open: boolean;
  copy: CheckinCopy["teachBack"];
  task: string;
  steps: readonly string[];
  passed: boolean;
  onPass: () => void;
  onClose: () => void;
}

/** Teach Back modal: explain the idea in your own words; a local heuristic grades it. */
export function TeachBackModal({ open, copy, task, steps, passed, onPass, onClose }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const [feedback, setFeedback] = useState<{ pass: boolean; reason: string } | null>(null);
  useDialogFocus(open, panelRef, onClose);

  useEffect(() => {
    if (!open) {
      setText("");
      setFeedback(null);
    }
  }, [open]);

  if (!open) return null;

  function handleSubmit(event?: FormEvent) {
    event?.preventDefault();
    if (passed) return;
    const result = gradeTeachBack(text, task, steps);
    setFeedback(result);
    if (result.pass) onPass();
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="dialog teachback-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="teachback-title"
        tabIndex={-1}
        data-testid="teachback-dialog"
      >
        <div className="dialog-head">
          <div>
            <span className="dialog-kicker">PROVE IT</span>
            <h2 className="dialog-title" id="teachback-title">
              {copy.title}
            </h2>
          </div>
          <button type="button" className="dialog-close" onClick={onClose} aria-label="Close Teach Back">
            ✕
          </button>
        </div>

        {passed ? (
          <>
            <p className="teachback-feedback pass" role="status">
              ✅ Teach Back passed for this plan. +10 momentum and a card drop.
            </p>
            <div className="dialog-actions">
              <button type="button" className="btn btn-neon" onClick={onClose}>
                Close
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <p className="dialog-body">{copy.body}</p>
            <p className="teachback-task">
              <span className="muted">Task:</span> {task || "—"}
            </p>
            <textarea
              className="teachback-input"
              data-autofocus
              aria-label="Your explanation in your own words"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={copy.placeholder}
              rows={4}
              maxLength={800}
            />
            {feedback && !feedback.pass && (
              <p className="teachback-feedback fail" role="alert">
                ❌ {feedback.reason}
              </p>
            )}
            <div className="dialog-actions">
              <button type="submit" className="btn btn-neon" disabled={!text.trim()}>
                {copy.submit}
              </button>
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                Not now
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
