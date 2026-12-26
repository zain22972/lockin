import { useEffect, useRef, useState, type FormEvent } from "react";
import { judgeWithPrism } from "../api";
import { gradeTeachBack, type CheckinCopy } from "../lib/checkins";
import { useDialogFocus } from "../lib/useDialogFocus";
import type { Language, PrismJudgeResponse } from "../types";
import { SourceBadge } from "./SourceBadge";

interface Props {
  open: boolean;
  copy: CheckinCopy["teachBack"];
  task: string;
  steps: readonly string[];
  language?: Language;
  passed: boolean;
  onPass: (prism?: PrismJudgeResponse) => void;
  onClose: () => void;
  serverMode?: string | null;
}

/** Teach Back modal: graded by Sarvam Prism (sarvam-prism) with instant local heuristic fallback. */
export function TeachBackModal({
  open,
  copy,
  task,
  steps,
  language = "hyderabadi",
  passed,
  serverMode = null,
  onPass,
  onClose,
}: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ pass: boolean; reason: string } | null>(null);
  const [prism, setPrism] = useState<PrismJudgeResponse | null>(null);
  useDialogFocus(open, panelRef, onClose);

  useEffect(() => {
    if (!open) {
      setText("");
      setFeedback(null);
      setPrism(null);
      setSubmitting(false);
    }
  }, [open]);

  if (!open) return null;

  async function handleSubmit(event?: FormEvent) {
    event?.preventDefault();
    if (passed || submitting || !text.trim()) return;
    setSubmitting(true);
    try {
      const judged = await judgeWithPrism({
        task,
        steps: [...steps],
        user_text: text,
        language,
        mode: "teach_back",
      });
      setPrism(judged);
      setFeedback({ pass: judged.pass_teach_back, reason: judged.reason });
      if (judged.pass_teach_back) onPass(judged);
    } catch {
      const local = gradeTeachBack(text, task, steps);
      setFeedback(local);
      if (local.pass) onPass();
    } finally {
      setSubmitting(false);
    }
  }

  const boostLabel =
    prism?.card_boost === "epic_boost"
      ? "EPIC RARITY BOOST"
      : prism?.card_boost === "rare_boost"
        ? "RARE RARITY BOOST"
        : "STANDARD DROP";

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
            <span className="dialog-kicker">PROVE IT · SARVAM PRISM</span>
            <h2 className="dialog-title" id="teachback-title">
              {copy.title}
            </h2>
          </div>
          <button type="button" className="dialog-close" onClick={onClose} aria-label="Close Teach Back">
            ✕
          </button>
        </div>

        {prism && (
          <div className="prism-meter" data-testid="prism-meter">
            <div className="prism-meter-head">
              <span className="prism-tag">🔮 {prism.model}</span>
              <span className={`prism-boost-pill boost-${prism.card_boost}`}>{boostLabel}</span>
            </div>
            <div className="prism-stats">
              <div className="prism-stat">
                <span>Mastery</span>
                <strong>{prism.mastery_pct}%</strong>
              </div>
              <div className="prism-stat">
                <span>Excuse Prob</span>
                <strong>{Math.round(prism.excuse_prob * 100)}%</strong>
              </div>
              <div className="prism-stat">
                <span>Source</span>
                <strong>
                  <SourceBadge source={prism.source} mode={serverMode} compact testId="prism-source" />
                </strong>
              </div>
            </div>
            <div className="steps-progress-bar">
              <div className="steps-progress-fill" style={{ width: `${prism.mastery_pct}%` }} />
            </div>
          </div>
        )}

        {passed ? (
          <>
            <p className="teachback-feedback pass" role="status">
              ✅ Teach Back passed for this plan. +10 momentum and a{" "}
              {prism?.card_boost === "epic_boost"
                ? "Prism Epic-boosted"
                : prism?.card_boost === "rare_boost"
                  ? "Prism Rare-boosted"
                  : ""}{" "}
              card drop.
            </p>
            <div className="dialog-actions">
              <button type="button" className="btn btn-neon" onClick={onClose}>
                Close
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)}>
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
              <button type="submit" className="btn btn-neon" disabled={!text.trim() || submitting}>
                {submitting ? "Scoring with Prism…" : copy.submit}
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
