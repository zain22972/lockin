import { describe, expect, it } from "vitest";
import { CHECKIN_CONFIG } from "../../src/lib/config";
import { appendTranscript, formatTranscriptTime, looksLikeExcuse, type TranscriptEntry } from "../../src/lib/transcript";

describe("transcript", () => {
  it("appends entries and trims whitespace", () => {
    const next = appendTranscript([], { at: 1000, kind: "user_prompt", text: "  study   RAG notes  " });
    expect(next).toHaveLength(1);
    expect(next[0].text).toBe("study RAG notes");
    expect(next[0].kind).toBe("user_prompt");
    expect(next[0].id).toBeTruthy();
  });

  it("ignores blank entries", () => {
    expect(appendTranscript([], { at: 1000, kind: "system", text: "   " })).toEqual([]);
  });

  it("caps the transcript size", () => {
    let entries: TranscriptEntry[] = [];
    for (let i = 0; i < CHECKIN_CONFIG.transcriptCap + 15; i++) {
      entries = appendTranscript(entries, { at: i, kind: "system", text: `entry ${i}` });
    }
    expect(entries).toHaveLength(CHECKIN_CONFIG.transcriptCap);
    expect(entries[0].text).toBe("entry 15");
    expect(entries[entries.length - 1].text).toBe(`entry ${CHECKIN_CONFIG.transcriptCap + 14}`);
  });

  it("normalises long text and timestamps", () => {
    const [entry] = appendTranscript([], { at: 0, kind: "bot_reply", text: "x".repeat(900) });
    expect(entry.text).toHaveLength(500);
    expect(formatTranscriptTime(new Date(2026, 0, 1, 9, 5, 7).getTime())).toBe("09:05:07");
  });

  it("detects procrastination excuses in English and Hinglish", () => {
    expect(looksLikeExcuse("study RAG embeddings, kal se pakka")).toBe(true);
    expect(looksLikeExcuse("I'll start tomorrow, thoda time chahiye")).toBe(true);
    expect(looksLikeExcuse("can't right now, after this reel")).toBe(true);
    expect(looksLikeExcuse("abhi nahi yaar, man nahi hai")).toBe(true);
    expect(looksLikeExcuse("study RAG embeddings, I keep scrolling")).toBe(false);
    expect(looksLikeExcuse("finish DBMS assignment chapter 4")).toBe(false);
  });
});
