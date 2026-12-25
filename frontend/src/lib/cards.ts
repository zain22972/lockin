/**
 * One central card-drop rules engine.
 *
 * Every drop event is keyed by a unique event id; awards are idempotent so reloading
 * or re-processing the same event can never duplicate a card in the binder.
 */
import { CARD_RULES, RARITY_HP, RARITY_ORDER, type CardDropEventType } from "./config";
import type { Card, Character, Rarity, Tier } from "../types";

export interface CardDropEvent {
  /** Stable unique key, e.g. "checklist:<planAt>", "streak:3", "teachback:<planAt>". */
  id: string;
  type: CardDropEventType;
  at: number;
  tier: Tier;
  character: Character;
}

export interface CardAward {
  eventId: string;
  card: Card;
}

export interface AwardResult {
  award: CardAward | null;
  awardedIds: string[];
}

const NAME: Record<Character, Record<Tier, string>> = {
  male: { bad: "Cooked Bot", mid: "Performative Bot", good: "Locked In Bot" },
  female: { bad: "Girlllll", mid: "Performative Girlie", good: "Girl Boss" },
};

const TYPE: Record<Tier, string> = { bad: "Chaos", mid: "Showbiz", good: "Focus" };

const MOVES: Record<Tier, string[]> = {
  bad: ["Larp Callout", "Doomscroll Detector", "Reality Check"],
  mid: ["Fake Busy", "Aesthetic Plan", "Coffee Boost"],
  good: ["Deep Focus", "Aura Farm", "Lock In"],
};

/** Weighted pick over rarity order. `rng` must return [0, 1). */
export function pickRarity(weights: Record<Rarity, number>, rng: () => number): Rarity {
  const total = RARITY_ORDER.reduce((sum, r) => sum + Math.max(0, weights[r] ?? 0), 0);
  if (total <= 0) return "Common";
  let roll = Math.min(0.999999, Math.max(0, rng())) * total;
  for (const rarity of RARITY_ORDER) {
    roll -= Math.max(0, weights[rarity] ?? 0);
    if (roll < 0) return rarity;
  }
  return RARITY_ORDER[RARITY_ORDER.length - 1];
}

export function evaluateCardDrop(
  event: CardDropEvent,
  awardedIds: readonly string[],
  rng: () => number = Math.random,
): CardAward | null {
  if (!event.id || awardedIds.includes(event.id)) return null;
  const weights = CARD_RULES[event.type];
  if (!weights) return null;
  const rarity = pickRarity(weights, rng);
  const card: Card = {
    id: `drop:${event.id}`,
    name: NAME[event.character][event.tier],
    character: event.character,
    tier: event.tier,
    rarity,
    hp: RARITY_HP[rarity],
    type: TYPE[event.tier],
    moves: [...MOVES[event.tier]],
    earnedAt: event.at,
  };
  return { eventId: event.id, card };
}

/** Idempotent award: returns the award (or null if already awarded) plus the next id set. */
export function awardCard(
  event: CardDropEvent,
  awardedIds: readonly string[],
  rng: () => number = Math.random,
): AwardResult {
  const award = evaluateCardDrop(event, awardedIds, rng);
  if (!award) return { award: null, awardedIds: [...awardedIds] };
  return { award, awardedIds: [...awardedIds, event.id] };
}
