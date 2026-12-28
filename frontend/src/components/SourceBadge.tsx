import { describeMode, describeSourceChain, type SourceInfo } from "../lib/source";

interface Props {
  /** Raw backend `source` (may be a chain like "sarvam-105b-conversations + mayura:v1"). */
  source?: string;
  /** Overall app mode from GET /status, so mock chains still read "Demo". */
  mode?: string | null;
  byok?: boolean;
  prefix?: string;
  compact?: boolean;
  testId?: string;
}

function resolve(source: string | undefined, mode: string | null | undefined, byok: boolean): SourceInfo {
  const info = describeSourceChain(source);
  if (info.kind === "mock" && mode && mode !== "mock") {
    // Server is live (or BYOK) yet this response is mock → say exactly that.
    const m = describeMode(mode, byok);
    return { ...info, label: `${m.label} unavailable → mock fallback`, detail: info.detail };
  }
  return info;
}

/** Small pill that always says whether data is real Sarvam output or mock. */
export function SourceBadge({ source, mode, byok = false, prefix, compact = false, testId }: Props) {
  const info = resolve(source, mode, byok);
  return (
    <span
      className={`source-badge src-${info.kind} ${compact ? "src-compact" : ""}`}
      title={info.detail}
      data-kind={info.kind}
      data-testid={testId ?? "source-badge"}
    >
      {prefix ? <span className="src-prefix">{prefix}</span> : null}
      <span className="src-tag">{info.tag}</span>
      {!compact && <span className="src-label">{info.label}</span>}
    </span>
  );
}

interface ModeProps {
  mode: string | null | undefined;
  byok?: boolean;
  testId?: string;
}

/** Top-bar chip: "🟢 Live Sarvam" vs "🟡 Demo mode". */
export function ModeBadge({ mode, byok = false, testId = "mode-badge" }: ModeProps) {
  const info = describeMode(mode, byok);
  return (
    <span
      className={`mode-badge mode-${info.kind}`}
      title={info.detail}
      data-kind={info.kind}
      data-testid={testId}
    >
      <span className="mode-dot" aria-hidden="true" />
      {info.label}
    </span>
  );
}
