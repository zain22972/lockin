import { TRANSCRIPT_KIND_LABEL, formatTranscriptTime, type TranscriptEntry } from "../lib/transcript";

/** Collapsible, capped session transcript (prompts, voice tasks, excuses, bot replies). */
export function TranscriptPanel({ entries }: { entries: readonly TranscriptEntry[] }) {
  return (
    <details className="panel transcript" data-testid="transcript">
      <summary className="transcript-summary">
        <span>📝 Session transcript</span>
        <span className="transcript-count">
          {entries.length} {entries.length === 1 ? "entry" : "entries"}
        </span>
      </summary>
      {entries.length === 0 ? (
        <p className="muted transcript-empty">
          Nothing logged yet — prompts, voice tasks, excuses caught and bot replies show up here.
        </p>
      ) : (
        <ol className="transcript-list">
          {entries.map((entry) => (
            <li key={entry.id} className={`transcript-item kind-${entry.kind}`}>
              <time className="transcript-time" dateTime={new Date(entry.at).toISOString()}>
                {formatTranscriptTime(entry.at)}
              </time>
              <span className="transcript-kind">{TRANSCRIPT_KIND_LABEL[entry.kind]}</span>
              <span className="transcript-text">{entry.text}</span>
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}
