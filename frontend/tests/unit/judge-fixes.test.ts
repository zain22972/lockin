import { describe, expect, it } from "vitest";
import { friendlyErrorText } from "../../src/api";
import { judgeBossAnswer } from "../../src/components/BossFight";
import { defaultBubble, genderSalutation } from "../../src/lib/language";
import { describeMode, describeSource, describeSourceChain, pronounceForTts } from "../../src/lib/source";
import { sanitizeLedger, type LedgerEntry } from "../../src/lib/storage";

describe("honest source badges", () => {
  it("marks mock results as mock, never live", () => {
    expect(describeSource("mock").kind).toBe("mock");
    expect(describeSource(undefined).kind).toBe("mock");
    expect(describeSource("sarvam-105b-conversations").kind).toBe("live");
    expect(describeSource("saaras:v4").tag).toBe("LIVE");
    expect(describeSource("bulbul:v4-flash").kind).toBe("live");
    expect(describeSource("sarvam-prism").kind).toBe("live");
    expect(describeSource("dictate-v1").kind).toBe("live");
    expect(describeSource("local-extract").tag).toBe("REAL");
    expect(describeSource("browser").tag).toBe("BROWSER");
  });

  it("a chain containing mock stays mock (mock + mayura:v1)", () => {
    const info = describeSourceChain("mock + mayura:v1");
    expect(info.kind).toBe("mock");
    expect(describeSourceChain("sarvam-105b-conversations + mayura:v1").kind).toBe("live");
  });

  it("mode badge distinguishes demo vs live vs BYOK", () => {
    expect(describeMode("mock", false).tag).toBe("MOCK");
    expect(describeMode("live", false).tag).toBe("LIVE");
    expect(describeMode("mock", true).tag).toBe("BYOK");
  });
});

describe("friendly errors (no raw JSON)", () => {
  it("extracts FastAPI detail strings", () => {
    const msg = friendlyErrorText('{"detail":"Co-op room \'LOCK-AB12\' not found."}', 404);
    expect(msg).toBe("Co-op room 'LOCK-AB12' not found.");
  });

  it("never leaks JSON or HTML for unknown errors", () => {
    expect(friendlyErrorText("", 502)).toMatch(/waking up/);
    expect(friendlyErrorText("<html><body>Bad gateway</body></html>", 502)).not.toContain("<");
    expect(friendlyErrorText('{"weird": {"nested": 1}}', 500)).not.toContain("{");
    expect(friendlyErrorText(`[{"loc":["body","task"],"msg":"Field required"}]`, 422)).toMatch(/valid/);
    expect(friendlyErrorText(`{"detail":[{"loc":["body","task"],"msg":"Field required"}]}`, 422)).toMatch(/Field required/);
  });
});

describe("TTS pronunciation", () => {
  it("spells out RAG / DBMS / API for natural speech", () => {
    const out = pronounceForTts("Study RAG embeddings, finish DBMS homework, fix the API");
    expect(out).toContain("rag embeddings");
    expect(out).toContain("D B M S");
    expect(out).toContain("A P I");
    expect(out).not.toMatch(/“|”/);
  });
});

describe("gender salutations", () => {
  it("female coach never greets with Bro / bhai / macha", () => {
    expect(genderSalutation("Bro you've been larping.", "female")).toContain("Bestie");
    expect(genderSalutation("Bhai tu 3 ghante se...", "female")).not.toContain("Bhai");
    expect(genderSalutation("ಮಚ್ಚಾ ಸ್ಕ್ರೀನ್ ಟೈಮ್?", "female")).not.toContain("ಮಚ್ಚಾ");
    expect(genderSalutation("Bro… screen time?", "male")).toBe("Bro… screen time?");
  });

  it("default bubbles follow the selected character", () => {
    expect(defaultBubble("english", "bad", "female")).not.toContain("Bro…");
    expect(defaultBubble("english", "bad", "male")).toContain("Bro…");
  });
});

describe("boss fight verdict before claim", () => {
  it("scores recall by plan keyword coverage", () => {
    const steps = ["Open your RAG notes and read one paragraph.", "Write one sentence on what an embedding stores."];
    const strong = judgeBossAnswer("RAG embeddings store vectors; an embedding stores meaning as numbers.", "RAG", steps);
    const weak = judgeBossAnswer("idk it is fine", "RAG", steps);
    expect(strong.score).toBeGreaterThan(weak.score);
    expect(strong.covered.length).toBeGreaterThan(0);
    expect(weak.missed).toContain("rag");
  });
});

describe("ledger persistence sanitizer", () => {
  it("keeps valid entries and drops junk", () => {
    const rows = sanitizeLedger([
      { id: "a", at: 1, unit: "aura", amount: 25, label: "Session" },
      { id: "b", at: "x", unit: "aura", amount: 1, label: "bad" },
      { nope: true },
    ] satisfies unknown[]);
    expect(rows).toHaveLength(1);
    expect((rows[0] as LedgerEntry).label).toBe("Session");
  });
});
