import { describe, expect, it } from "vitest";
import { CARD_RULES, RARITY_HP, RARITY_ORDER, STREAK_MILESTONE_EVERY, type CardDropEventType } from "../../src/lib/config";
import { awardCard, evaluateCardDrop, pickRarity, type CardDropEvent } from "../../src/lib/cards";

const T0 = 1_700_000_000_000;

function ev(type: CardDropEventType, id = "evt-1", overrides: Partial<CardDropEvent> = {}): CardDropEvent {
  return { id, type, at: T0, tier: "mid", character: "male", ...overrides };
}

describe("rarity weights", () => {
  it("has non-negative weights for every event type and every rarity", () => {
    for (const type of Object.keys(CARD_RULES) as CardDropEventType[]) {
      const weights = CARD_RULES[type];
      for (const rarity of RARITY_ORDER) {
        expect(weights[rarity]).toBeGreaterThanOrEqual(0);
      }
      expect(Object.values(weights).reduce((a, b) => a + b, 0)).toBe(100);
    }
  });

  it("maps the rng roll onto cumulative rarity ranges", () => {
    const w = CARD_RULES.checklist_complete; // Common 60, Rare 30, Epic 9, Legendary 1
    expect(pickRarity(w, () => 0)).toBe("Common");
    expect(pickRarity(w, () => 0.5999)).toBe("Common");
    expect(pickRarity(w, () => 0.6)).toBe("Rare");
    expect(pickRarity(w, () => 0.8999)).toBe("Rare");
    expect(pickRarity(w, () => 0.9)).toBe("Epic");
    expect(pickRarity(w, () => 0.9899)).toBe("Epic");
    expect(pickRarity(w, () => 0.99)).toBe("Legendary");
    expect(pickRarity(w, () => 0.9999)).toBe("Legendary");
  });

  it("handles degenerate weights and clamps rng to [0, 1)", () => {
    expect(pickRarity({ Common: 0, Rare: 100, Epic: 0, Legendary: 0 }, () => 0.5)).toBe("Rare");
    expect(pickRarity({ Common: 0, Rare: 0, Epic: 0, Legendary: 0 }, () => 0.5)).toBe("Common");
    expect(pickRarity({ Common: 50, Rare: 50, Epic: 0, Legendary: 0 }, () => 1.5)).toBe("Rare");
    expect(pickRarity({ Common: 50, Rare: 50, Epic: 0, Legendary: 0 }, () => -1)).toBe("Common");
  });
});

describe("central card-drop engine", () => {
  it("builds a full card for the event's tier and character", () => {
    const card = evaluateCardDrop(ev("checklist_complete", "session:1", { tier: "good", character: "female" }), [], () => 0.99);
    expect(card).not.toBeNull();
    expect(card?.eventId).toBe("session:1");
    expect(card?.card).toMatchObject({
      id: "drop:session:1",
      name: "Girl Boss",
      character: "female",
      tier: "good",
      rarity: "Legendary",
      hp: RARITY_HP.Legendary,
      type: "Focus",
      earnedAt: T0,
    });
    expect(card?.card.moves).toEqual(["Deep Focus", "Aura Farm", "Lock In"]);
  });

  it("names cards per character and tier", () => {
    expect(evaluateCardDrop(ev("teach_back_pass", "t1", { tier: "bad", character: "male" }), [], () => 0.2)?.card.name).toBe("Cooked Bot");
    expect(evaluateCardDrop(ev("teach_back_pass", "t2", { tier: "bad", character: "female" }), [], () => 0.2)?.card.name).toBe("Girlllll");
    expect(evaluateCardDrop(ev("teach_back_pass", "t3", { tier: "mid", character: "male" }), [], () => 0.2)?.card.name).toBe("Performative Bot");
    expect(evaluateCardDrop(ev("teach_back_pass", "t4", { tier: "mid", character: "female" }), [], () => 0.2)?.card.name).toBe("Performative Girlie");
    expect(evaluateCardDrop(ev("teach_back_pass", "t5", { tier: "good", character: "male" }), [], () => 0.2)?.card.name).toBe("Locked In Bot");
    expect(evaluateCardDrop(ev("teach_back_pass", "t6", { tier: "bad", character: "male" }), [], () => 0.99)?.card.moves).toEqual([
      "Larp Callout",
      "Doomscroll Detector",
      "Reality Check",
    ]);
  });

  it("is idempotent per event id and returns the id list to persist", () => {
    const first = awardCard(ev("checkin_answered", "checkin:1"), [], () => 0.1);
    expect(first.award).not.toBeNull();
    expect(first.awardedIds).toEqual(["checkin:1"]);

    // Re-processing the same event (reload, duplicate notification click) is a no-op.
    const second = awardCard(ev("checkin_answered", "checkin:1"), first.awardedIds, () => 0.1);
    expect(second.award).toBeNull();
    expect(second.awardedIds).toEqual(["checkin:1"]);

    // A different event still drops.
    const third = awardCard(ev("checkin_answered", "checkin:2"), second.awardedIds, () => 0.1);
    expect(third.award?.card.id).toBe("drop:checkin:2");
    expect(third.awardedIds).toEqual(["checkin:1", "checkin:2"]);
  });

  it("evaluateCardDrop refuses empty, already-awarded and unknown event types", () => {
    expect(evaluateCardDrop(ev("checkin_answered", ""), [], () => 0.1)).toBeNull();
    expect(evaluateCardDrop(ev("checkin_answered", "x"), ["x"], () => 0.1)).toBeNull();
    const unknown = { ...ev("checkin_answered", "y"), type: "made_up" as CardDropEventType };
    expect(evaluateCardDrop(unknown, [], () => 0.1)).toBeNull();
  });

  it("supports all five drop event types with different weight profiles", () => {
    const types: CardDropEventType[] = [
      "checklist_complete",
      "teach_back_pass",
      "streak_milestone",
      "checkin_answered",
      "boss_fight_revision_complete",
    ];
    for (const type of types) {
      const award = awardCard(ev(type, `id:${type}`), [], () => 0.5);
      expect(award.award, type).not.toBeNull();
      expect(RARITY_ORDER).toContain(award.award?.card.rarity);
      expect(award.award?.card.hp).toBe(RARITY_HP[award.award!.card.rarity]);
    }
    expect(CARD_RULES.streak_milestone.Common).toBe(0);
    expect(CARD_RULES.teach_back_pass.Legendary).toBeGreaterThan(CARD_RULES.checkin_answered.Legendary);
    expect(STREAK_MILESTONE_EVERY).toBeGreaterThanOrEqual(1);
  });
});
