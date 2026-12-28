import { useCallback, useEffect, useRef, useState } from "react";

export interface PlainToast {
  id: number;
  text: string;
  tone?: "info" | "error" | "success";
}

interface Props {
  toasts: readonly PlainToast[];
  onDone: (id: number) => void;
  durationMs?: number;
}

/**
 * Queued toasts: only one shows at a time (stacked max 3 chips below), each auto-dismisses,
 * so a burst of messages never wipes out the previous one.
 */
export function ToastStack({ toasts, onDone, durationMs = 2600 }: Props) {
  const current = toasts[0];
  const id = current?.id;
  // Keep the latest callback in a ref: a parent re-render (e.g. timer ticking every
  // second) must NOT restart the dismiss timer, otherwise toasts never go away.
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    if (id === undefined) return;
    const t = window.setTimeout(() => onDoneRef.current(id), durationMs);
    return () => window.clearTimeout(t);
  }, [id, durationMs]);

  if (!current) return null;
  const queued = toasts.slice(1, 3);
  return (
    <div className="toast-stack" data-testid="toast-stack">
      <div
        key={current.id}
        className={`toast toast-${current.tone ?? "info"}`}
        role="status"
        aria-live="polite"
        onClick={() => onDoneRef.current(current.id)}
      >
        <span className="toast-text">{current.text}</span>
      </div>
      {queued.map((q) => (
        <div key={q.id} className="toast-queued" aria-hidden="true">
          {q.text}
        </div>
      ))}
    </div>
  );
}

/** Tiny hook to keep the queue logic testable and out of App. */
export function useToastQueue() {
  const [toasts, setToasts] = useState<PlainToast[]>([]);
  const seq = useState(() => ({ n: 0 }))[0];
  const push = useCallback((text: string, tone: PlainToast["tone"] = "info") => {
    seq.n += 1;
    const next = { id: seq.n, text, tone };
    setToasts((prev) => [...prev.slice(-4), next]);
  }, [seq]);
  const done = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);
  /** Drop all info/success toasts (errors are kept) — used when a plan is ready. */
  const clearInfo = useCallback(() => {
    setToasts((prev) => prev.filter((t) => t.tone === "error"));
  }, []);
  return { toasts, push, done, clearInfo };
}
