import { useEffect, useState } from "react";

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

  useEffect(() => {
    if (id === undefined) return;
    const t = window.setTimeout(() => onDone(id), durationMs);
    return () => window.clearTimeout(t);
  }, [id, durationMs, onDone]);

  if (!current) return null;
  const queued = toasts.slice(1, 3);
  return (
    <div className="toast-stack" data-testid="toast-stack">
      <div key={current.id} className={`toast toast-${current.tone ?? "info"}`} role="status" aria-live="polite">
        {current.text}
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
  function push(text: string, tone: PlainToast["tone"] = "info") {
    seq.n += 1;
    const next = { id: seq.n, text, tone };
    setToasts((prev) => [...prev.slice(-4), next]);
  }
  function done(id: number) {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }
  return { toasts, push, done };
}
