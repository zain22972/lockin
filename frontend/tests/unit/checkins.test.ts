import { describe, expect, it } from "vitest";
import {
  CHECKIN_CONFIG,
  DEFAULT_BOT_CUSTOMIZATION,
  DEFAULT_ROAST_TIER,
  MOMENTUM_CONFIG,
  PERSONAS,
  ROAST_TIERS,
  SPEAKERS,
  TIMER_PRESETS,
  VALID_SPEAKERS,
  customizationAccess,
  deepLinkFor,
  parseFocusTarget,
  personaFor,
  speakerFor,
} from "../../src/lib/config";
import {
  checkinCopy,
  checkinDue,
  checklistNudgeDue,
  clearPendingCheckin,
  createCheckinState,
  gradeTeachBack,
  markCheckinAnswered,
  markCheckinPrompt,
  markChecklistNudge,
  markTeachBackPrompt,
  teachBackDue,
} from "../../src/lib/checkins";
import { appendTranscript, formatTranscriptTime } from "../../src/lib/transcript";
import { LANGUAGES } from "../../src/lib/language";

const MIN = 60 * 1000;
const T0 = 1_700_000_000_000;
const PLAN = T0;
const dueBase = {
  state: createCheckinState(),
  now: PLAN + 5 * MIN,
  planAt: PLAN,
  intervalMinutes: 5,
  hasPlan: true,
  hasUnchecked: true,
  running: false,
};

describe("config sanity", () => {
  it("keeps required presets, deltas and weights in one config", () => {
    expect([...TIMER_PRESETS]).toEqual([5, 15, 25, 45, 60]);
    expect(MOMENTUM_CONFIG.start).toBe(60);
    expect(MOMENTUM_CONFIG.deltas).toEqual({
      timer_done: 10,
      task_checked: 5,
      teach_back_pass: 10,
      checkin_answered: 3,
      pause_penalty: -2,
      abandon: -8,
      checkin_ignored: -3,
    });
    expect(MOMENTUM_CONFIG.freePauses).toBe(2);
    expect(MOMENTUM_CONFIG.graceMs).toBe(2 * MIN);
    expect(CHECKIN_CONFIG.intervals).toContain(CHECKIN_CONFIG.defaultMinutes);
    expect(DEFAULT_ROAST_TIER).toBe("clean");
    expect(ROAST_TIERS.map((t) => t.id)).toEqual(["clean", "mild", "unfiltered"]);
  });

  it("maps bot gender + language to documented Bulbul speaker ids", () => {
    expect(speakerFor("male", "hyderabadi")).toBe("sunny_enhi_customer");
    expect(speakerFor("male", "hinglish")).toBe("sunny_enhi_customer");
    expect(speakerFor("female", "hyderabadi")).toBe("simran_enhi_customer");
    expect(speakerFor("female", "hindi")).toBe("aparna_hi_customer");
    expect(speakerFor("male", "hindi")).toBe("shubh_hi_customer");
    expect(speakerFor("male", "english")).toBe("shubh_en_recovery");
    expect(speakerFor("female", "english")).toBe("aparna_en_companion");
    for (const who of ["male", "female"] as const) {
      for (const lang of LANGUAGES) {
        expect(SPEAKERS[who][lang]).toMatch(/^[a-z]+_[a-z0-9]+_[a-z0-9_]+$/);
        expect(VALID_SPEAKERS).toContain(SPEAKERS[who][lang]);
      }
    }
    expect(personaFor("male")).toBe("sharp_funny");
    expect(personaFor("female")).toBe("supportive_tough_love");
    expect(PERSONAS.male.id).toBe("sharp_funny");
  });

  it("locks bot customization in Cooked and allows it in Performative / Locked-In", () => {
    const bad = customizationAccess("bad");
    expect(bad.editable).toBe(false);
    expect(bad.reason).toMatch(/Cooked/i);
    expect(customizationAccess("mid")).toEqual({ editable: true, reason: null });
    expect(customizationAccess("good")).toEqual({ editable: true, reason: null });
    expect(DEFAULT_BOT_CUSTOMIZATION.auraColor).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it("builds and parses notification deep links", () => {
    expect(deepLinkFor("task")).toBe("?tab=lockin&focus=task");
    expect(parseFocusTarget("?tab=lockin&focus=task")).toBe("task");
    expect(parseFocusTarget("?focus=teachback")).toBe("teachback");
    expect(parseFocusTarget("?focus=checkin")).toBe("checkin");
    expect(parseFocusTarget("?focus=evil")).toBeNull();
    expect(parseFocusTarget("")).toBeNull();
  });
});

describe("check-in scheduler", () => {
  it("fires 'Have you started?' once per interval while unchecked and not running", () => {
    expect(checkinDue({ ...dueBase, now: PLAN + 5 * MIN - 1 })).toBe(false);
    expect(checkinDue(dueBase)).toBe(true);
    expect(checkinDue({ ...dueBase, running: true })).toBe(false);
    expect(checkinDue({ ...dueBase, hasPlan: false })).toBe(false);
    expect(checkinDue({ ...dueBase, hasUnchecked: false })).toBe(false);
  });

  it("never stacks prompts while one is pending", () => {
    let state = markCheckinPrompt(createCheckinState(), PLAN + 5 * MIN);
    expect(state.pendingSince).toBe(PLAN + 5 * MIN);
    expect(checkinDue({ ...dueBase, state, now: PLAN + 6 * MIN })).toBe(false);
    expect(checkinDue({ ...dueBase, state, now: PLAN + 60 * MIN })).toBe(false);

    state = markCheckinAnswered(state, PLAN + 6 * MIN);
    expect(state.pendingSince).toBeNull();
    expect(checkinDue({ ...dueBase, state, now: PLAN + 6 * MIN + 5 * MIN - 1 })).toBe(false);
    expect(checkinDue({ ...dueBase, state, now: PLAN + 6 * MIN + 5 * MIN })).toBe(true);
  });

  it("clears a pending prompt safely", () => {
    const pending = markCheckinPrompt(createCheckinState(), T0);
    expect(clearPendingCheckin(pending).pendingSince).toBeNull();
    const idle = createCheckinState();
    expect(clearPendingCheckin(idle)).toBe(idle);
  });

  it("schedules unchecked checklist nudges on their own cadence", () => {
    expect(checklistNudgeDue(createCheckinState(), PLAN + 1000, PLAN, true)).toBe(false);
    expect(checklistNudgeDue(createCheckinState(), PLAN + CHECKIN_CONFIG.checklistNudgeMs, PLAN, true)).toBe(true);
    expect(checklistNudgeDue(createCheckinState(), PLAN + CHECKIN_CONFIG.checklistNudgeMs, PLAN, false)).toBe(false);
    const nudged = markChecklistNudge(createCheckinState(), PLAN + CHECKIN_CONFIG.checklistNudgeMs);
    expect(checklistNudgeDue(nudged, PLAN + CHECKIN_CONFIG.checklistNudgeMs + 1000, PLAN, true)).toBe(false);
    expect(checklistNudgeDue(nudged, PLAN + 2 * CHECKIN_CONFIG.checklistNudgeMs, PLAN, true)).toBe(true);
  });

  it("prompts Teach Back after a short delay and only until passed", () => {
    expect(teachBackDue(createCheckinState(), T0 + 1000, T0, false)).toBe(false);
    expect(teachBackDue(createCheckinState(), T0 + CHECKIN_CONFIG.teachBackPromptDelayMs, T0, false)).toBe(true);
    expect(teachBackDue(createCheckinState(), T0 + 10 * MIN, T0, true)).toBe(false);
    expect(teachBackDue(createCheckinState(), T0 + 10 * MIN, null, false)).toBe(false);
    const marked = markTeachBackPrompt(createCheckinState(), T0 + 10 * MIN);
    expect(marked.lastTeachBackPromptAt).toBe(T0 + 10 * MIN);
  });

  it("has localized copy for every language", () => {
    for (const lang of LANGUAGES) {
      const copy = checkinCopy(lang);
      expect(copy.checkin.title).toBe("Have you started?");
      expect(copy.checkin.body.length).toBeGreaterThan(10);
      expect(copy.teachBack.title.length).toBeGreaterThan(10);
      expect(copy.checklistNudge.body.length).toBeGreaterThan(10);
    }
  });
});

describe("Teach Back grading", () => {
  const task = "study RAG embeddings, I keep scrolling";
  const steps = ["Read the RAG notes", "Write one sentence about embeddings", "Practice two questions"];

  it("fails short or unrelated answers", () => {
    expect(gradeTeachBack("", task, steps).pass).toBe(false);
    expect(gradeTeachBack("idk basically", task, steps).pass).toBe(false);
    const unrelated = gradeTeachBack("I ate a very large pizza for dinner tonight with friends", task, steps);
    expect(unrelated.pass).toBe(false);
    expect(unrelated.reason).toMatch(/task|key idea/i);
  });

  it("passes a real explanation that connects to the task", () => {
    const ok = gradeTeachBack("RAG embeddings let me retrieve the notes, then the model answers using them.", task, steps);
    expect(ok.pass).toBe(true);
  });
});

describe("transcript helpers", () => {
  it("trims, ignores empty text, appends and keeps newest entries within the cap", () => {
    let entries = appendTranscript([], { at: T0, kind: "user_prompt", text: "   ", id: "skip" });
    expect(entries).toEqual([]);
    entries = appendTranscript(entries, { at: T0, kind: "user_prompt", text: "  study   notes ", id: "a" });
    expect(entries).toEqual([{ id: "a", at: T0, kind: "user_prompt", text: "study notes" }]);

    let capped: ReturnType<typeof appendTranscript> = [];
    for (let i = 0; i < 8; i++) {
      capped = appendTranscript(capped, { at: T0 + i, kind: "system", text: `line ${i}`, id: `l${i}` }, 5);
    }
    expect(capped).toHaveLength(5);
    expect(capped[0].text).toBe("line 3");
    expect(capped[4].text).toBe("line 7");
  });

  it("formats local timestamps as HH:MM:SS", () => {
    const date = new Date(2026, 11, 25, 9, 5, 7);
    expect(formatTranscriptTime(date.getTime())).toBe("09:05:07");
  });
});
