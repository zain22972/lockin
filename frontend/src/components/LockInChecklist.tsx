import { useState } from "react";

export interface PreflightItem {
  id: string;
  text: string;
  done: boolean;
}

interface LockInChecklistProps {
  items: PreflightItem[];
  onToggle: (id: string) => void;
  onAdd: (text: string) => void;
  onReset: () => void;
}

export const DEFAULT_PREFLIGHT_ITEMS: readonly PreflightItem[] = [
  { id: "pf-1", text: "Put phone face-down or in another room", done: false },
  { id: "pf-2", text: "Pick one concrete goal (study, code, or cooking plan)", done: false },
  { id: "pf-3", text: "Arm the Focus Timer and press Start", done: false },
];

export function LockInChecklist({ items, onToggle, onAdd, onReset }: LockInChecklistProps) {
  const [draft, setDraft] = useState("");
  const doneCount = items.filter((i) => i.done).length;
  const pct = items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0;

  function submitAdd() {
    const clean = draft.trim();
    if (!clean) return;
    onAdd(clean);
    setDraft("");
  }

  return (
    <section className="panel checklist-panel" data-testid="lockin-checklist">
      <div className="checklist-head">
        <div>
          <span className="checklist-kicker">ALWAYS-ON RITUAL</span>
          <h2 className="section-title">LOCK IN CHECKLIST</h2>
        </div>
        <div className="checklist-head-right">
          <span className="checklist-pill">
            {doneCount}/{items.length} ready
          </span>
          {doneCount > 0 && (
            <button type="button" className="btn-link" onClick={onReset}>
              Reset
            </button>
          )}
        </div>
      </div>

      <div className="steps-progress" aria-label="Lock In checklist progress">
        <div className="steps-progress-bar">
          <div className="steps-progress-fill" style={{ width: `${pct}%` }} />
        </div>
        <span className="steps-progress-label">{pct}%</span>
      </div>

      <ul className="preflight-steps">
        {items.map((item, idx) => (
          <li key={item.id} className={item.done ? "step-done" : ""}>
            <label>
              <input type="checkbox" checked={item.done} onChange={() => onToggle(item.id)} />
              <span className="step-num">{idx + 1}</span>
              <span className="step-text">{item.text}</span>
            </label>
          </li>
        ))}
      </ul>

      <div className="checklist-add-row">
        <input
          type="text"
          className="checklist-add-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              submitAdd();
            }
          }}
          placeholder="Add your own Lock In checklist item…"
          maxLength={140}
          aria-label="Add custom checklist item"
          data-testid="preflight-add-input"
        />
        <button
          type="button"
          className="btn btn-ghost checklist-add-btn"
          onClick={submitAdd}
          disabled={!draft.trim()}
          data-testid="preflight-add-btn"
        >
          + Add
        </button>
      </div>
    </section>
  );
}
