import { useEffect, useRef, useState, type FormEvent } from "react";
import { useDialogFocus } from "../lib/useDialogFocus";

interface Props {
  open: boolean;
  task: string;
  steps: readonly string[];
  round: number;
  onComplete: (answer: string) => void;
  onClose: () => void;
}

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

/**
 * Boss Fight Revision: a quick from-memory revision round. Completing it drops a card
 * through the central card rules engine (once per round id).
 */
export function BossFightModal({ open, task, steps, round, onComplete, onClose }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [answer, setAnswer] = useState("");
  useDialogFocus(open, panelRef, onClose);

  useEffect(() => {
    if (!open) setAnswer("");
  }, [open]);

  if (!open) return null;

  const enough = wordCount(answer) >= 3;
  const prompt = steps[0] ?? "the hardest idea in your plan";

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!enough) return;
    onComplete(answer);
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
        className="dialog bossfight-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bossfight-title"
        tabIndex={-1}
        data-testid="bossfight-dialog"
      >
        <div className="dialog-head">
          <div>
            <span className="dialog-kicker">BOSS FIGHT · ROUND {round}</span>
            <h2 className="dialog-title" id="bossfight-title">
              ⚔️ Revision time
            </h2>
          </div>
          <button type="button" className="dialog-close" onClick={onClose} aria-label="Close Boss Fight Revision">
            ✕
          </button>
        </div>
        <p className="dialog-body">
          No notes. No scrolling. Explain one idea from <b>{task || "your task"}</b> from memory, then go check
          what you missed.
        </p>
        <p className="teachback-task">
          <span className="muted">Round {round} prompt:</span> What would an exam ask about “{prompt}”?
        </p>
        <form onSubmit={handleSubmit}>
          <textarea
            className="teachback-input"
            data-autofocus
            aria-label="Your revision answer from memory"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Answer from memory — 2–3 lines is enough…"
            rows={4}
            maxLength={800}
          />
          <div className="dialog-actions">
            <button type="submit" className="btn btn-neon" disabled={!enough}>
              Revision done — drop my card
            </button>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Retreat
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
