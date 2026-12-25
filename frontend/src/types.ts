import type { Language } from "./lib/language";

export type { Language };
export type Tier = "good" | "mid" | "bad";
export type Character = "male" | "female";
export type Rarity = "Common" | "Rare" | "Epic" | "Legendary";
export type RoastTier = "clean" | "mild" | "unfiltered";

export interface TaskResponse {
  roast: string;
  steps: string[];
  first_step_done: string;
  task_type: string;
  bot_state: string;
  bot_tier: Tier;
  score: number;
  source: string;
  language?: Language;
  transcript?: string;
  transcript_source?: string;
}

export interface TaskRequest {
  task: string;
  roast_intensity: number;
  swear_filter: boolean;
  character: Character;
  tasks_done: number;
  tasks_delayed: number;
  streak: number;
  language: Language;
  /** Part 5: optional tier + persona; legacy clients can omit both. */
  roast_tier?: RoastTier;
  persona?: string;
}

export interface RoastVoiceResponse {
  audio_base64: string;
  source: string;
  language_code?: string;
  speaker?: string;
}

export interface Card {
  id: string;
  name: string;
  character: Character;
  tier: Tier;
  rarity: Rarity;
  hp: number;
  type: string;
  moves: string[];
  earnedAt: number;
}

export interface Progress {
  aura: number;
  streak: number;
  sessions: number;
  cards: Card[];
  /** Local YYYY-MM-DD of the last completed lock-in, used for streak-dying reminders. */
  lastSessionDate?: string;
}

// Mirrors backend/bot.py — preview state before/without an API call
export function computeScore(done: number, delayed: number, streak: number): number {
  return Math.max(0, Math.min(100, 50 + done * 10 - delayed * 20 + streak * 5));
}

export function tierFromScore(score: number): Tier {
  return score >= 70 ? "good" : score >= 30 ? "mid" : "bad";
}

export function stateName(tier: Tier, character: Character): string {
  if (character === "female") {
    return tier === "good" ? "Girl Boss" : tier === "mid" ? "Performative Girlie" : "Girlllll";
  }
  return tier === "good" ? "Locked In Bot" : tier === "mid" ? "Performative Bot" : "Cooked Bot";
}

export function rarityFor(tier: Tier, streak: number): Rarity {
  if (tier === "good") return streak >= 2 ? "Legendary" : "Epic";
  if (tier === "mid") return "Rare";
  return "Common";
}

export function makeCard(result: TaskResponse, character: Character, streakAfter: number): Card {
  const tier = result.bot_tier;
  const moves: Record<Tier, string[]> = {
    bad: ["Larp Callout", "Doomscroll Detector", "Reality Check"],
    mid: ["Fake Busy", "Aesthetic Plan", "Coffee Boost"],
    good: ["Deep Focus", "Aura Farm", "Lock In"],
  };
  const type: Record<Tier, string> = { bad: "Chaos", mid: "Showbiz", good: "Focus" };
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: result.bot_state,
    character,
    tier,
    rarity: rarityFor(tier, streakAfter),
    hp: Math.max(30, result.score),
    type: type[tier],
    moves: moves[tier],
    earnedAt: Date.now(),
  };
}
