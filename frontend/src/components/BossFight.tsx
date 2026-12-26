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

const STOP = new Set([
  "the","and","for","with","your","from","this","that","then","into","open","read","write","set","your","have","what","when","about","make","take","done","first","step","notes","one","all","use","its","you","are","was","were","will","can","just","them","they","some","more","now","ask","exam","from","memory","explain","idea","task","plan",
]);

function keywords(text: string): string[] {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [];
  return [...new Set(words.filter((w) => !STOP.has(w)))].slice(0, 12);
}

export interface BossVerdict {
  score: number;
  level: "strong" | "ok" | "weak";
  label: string;
  covered: string[];
  missed: string[];
}

/** Recall check: how many plan keywords the from-memory answer actually mentions. */
export function judgeBossAnswer(answer: string, task: string, steps: readonly string[]): BossVerdict {
  const source = keywords([task, ...steps, ...steps].join(" "));
  const ans = answer.toLowerCase();
  const covered = source.filter((k) => ans.includes(k));
  const missed = source.filter((k) => !ans.includes(k));
  const words = wordCount(answer);
  const coverage = source.length ? covered.length / source.length : 0;
  const score = Math.round(Math.min(100, coverage * 80 + Math.min(words, 40) * 0.5));
  const level: BossVerdict["level"] = score >= 70 ? "strong" : score >= 40 ? "ok" : "weak";
  const label =
    level === "strong"
      ? "Boss defeated — that's real recall!"
      : level === "ok"
        ? "Solid hit — a bit more detail next round."
        : "Glancing blow — re-read the plan, then run it again.";
  return { score, level, label, covered: covered.slice(0, 8), missed: missed.slice(0, 6) };
}

/**
 * Boss Fight Revision: a quick from-memory revision round. Completing it drops a card
 * through the central card rules engine (once per round id). The verdict is shown BEFORE
 * the card drop so the reward never precedes the proof.
 */
export function BossFightModal({ open, task, steps, round, onComplete, onClose }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [answer, setAnswer] = useState("");
  const [verdict, setVerdict] = useState<BossVerdict | null>(null);
  useDialogFocus(open, panelRef, onClose);

  useEffect(() => {
    if (!open) {
      setAnswer("");
      setVerdict(null);
    }
  }, [open]);

  if (!open) return null;

  const enough = wordCount(answer) >= 3;
  const prompt = steps[0] ?? "the hardest idea in your plan";

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!enough || verdict) return;
    setVerdict(judgeBossAnswer(answer, task, steps));
  }

  function claimCard() {
    if (!verdict) return;
    onComplete(answer);
    setVerdict(null);
    setAnswer("");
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
        {verdict ? (
          <div className={`boss-verdict verdict-${verdict.level}`} role="status" data-testid="boss-verdict">
            <div className="boss-verdict-head">
              <span className="boss-verdict-score">{verdict.score}</span>
              <div>
                <div className="boss-verdict-level">{verdict.label}</div>
                <div className="muted boss-verdict-sub">Recall check on “{prompt}” · {wordCount(answer)} words</div>
              </div>
            </div>
            <div className="boss-verdict-terms">
              <div>
                <span className="muted">Hit:</span>{" "}
                {verdict.covered.length ? verdict.covered.map((k) => <span key={k} className="term-hit">{k}</span>) : <span className="muted">none</span>}
              </div>
              <div>
                <span className="muted">Missed:</span>{" "}
                {verdict.missed.length ? verdict.missed.map((k) => <span key={k} className="term-miss">{k}</span>) : <span className="muted">nothing 🎯</span>}
              </div>
            </div>
            <div className="dialog-actions">
              <button type="button" className="btn btn-gold" onClick={claimCard} data-testid="boss-claim">
                Claim Boss Fight card 🃏
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setVerdict(null)}>
                Try again
              </button>
            </div>
          </div>
        ) : (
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
                Get verdict
              </button>
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                Retreat
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
