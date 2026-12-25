/**
 * Collapsible session transcript: timestamped user prompts, excuses caught, voice tasks
 * and bot replies. Capped in size so storage never grows without bound.
 */
import { CHECKIN_CONFIG } from "./config";

export type TranscriptKind = "user_prompt" | "voice_task" | "bot_reply" | "excuse_caught" | "system";

export interface TranscriptEntry {
  id: string;
  at: number;
  kind: TranscriptKind;
  text: string;
}

export function appendTranscript(
  entries: readonly TranscriptEntry[],
  entry: Omit<TranscriptEntry, "id"> & { id?: string },
  cap: number = CHECKIN_CONFIG.transcriptCap,
): TranscriptEntry[] {
  const text = entry.text.replace(/\s+/g, " ").trim();
  if (!text) return [...entries];
  const id = entry.id ?? `${entry.at}-${entries.length}-${Math.random().toString(36).slice(2, 7)}`;
  return [...entries, { ...entry, id, text: text.slice(0, 500) }].slice(-cap);
}

export function formatTranscriptTime(at: number): string {
  const d = new Date(at);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

export const TRANSCRIPT_KIND_LABEL: Record<TranscriptKind, string> = {
  user_prompt: "You",
  voice_task: "Voice task",
  bot_reply: "Bot",
  excuse_caught: "Excuse caught",
  system: "System",
};

/**
 * Cheap offline heuristic for "I'll start later" style excuses. Flags procrastination
 * language so the transcript can call it out ("excuse caught").
 */
const EXCUSE_RE =
  /\b(kal|tomorrow|later|baad\s*me(?:in)?|thoda\s*time|start\s*karta|shuru\s*kar(?:ta|unga|na)|abhi\s+nahi|not\s+now|can'?t\s+(?:right\s+)?now|nahi\s+kar(?:ta|na)|skip(?:ping)?|next\s+week|jab\s+(?:bhi|tak)|man\s+nahi|tired|sleepy|busy\s+right\s+now|after\s+this\s+reel)\b/i;

export function looksLikeExcuse(text: string): boolean {
  return EXCUSE_RE.test(text);
}
