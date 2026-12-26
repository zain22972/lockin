/**
 * LOCK IN — single source of truth for tunable Part 5 values.
 * Everything that influences score, timer, card drops, voice or check-ins lives here.
 */
import type { Character, Language, Rarity, RoastTier, Tier } from "../types";

/* --------------------------------- timer --------------------------------- */

export const TIMER_PRESETS = [5, 15, 25, 45, 60] as const;
export const DEFAULT_TIMER_MINUTES = 25;
export const CUSTOM_TIMER_MIN = 1;
export const CUSTOM_TIMER_MAX = 180;

/* -------------------------------- momentum ------------------------------- */

export const MOMENTUM_CONFIG = {
  start: 60,
  min: 0,
  max: 100,
  deltas: {
    timer_done: 10,
    task_checked: 5,
    teach_back_pass: 10,
    checkin_answered: 3,
    pause_penalty: -2,
    abandon: -8,
    checkin_ignored: -3,
  },
  /** The first two pauses are free; every pause beyond the second costs -2. */
  freePauses: 2,
  /** 2-minute grace period before an abandon or ignored check-in is penalised. */
  graceMs: 2 * 60 * 1000,
  /** Hysteresis bands between mood tiers. */
  mood: {
    initial: "mid" as Tier,
    goodEnter: 72,
    goodExit: 64,
    badEnter: 28,
    badExit: 36,
  },
  /** Recovery bonus after a slump. */
  recovery: {
    slumpBelow: 30,
    rise: 15,
    bonus: 5,
  },
  eventLogCap: 50,
} as const;

/* --------------------------------- cards --------------------------------- */

export type CardDropEventType =
  | "checklist_complete"
  | "teach_back_pass"
  | "streak_milestone"
  | "checkin_answered"
  | "boss_fight_revision_complete"
  | "coop_session";

export const STREAK_MILESTONE_EVERY = 3;

export const CARD_RULES: Record<CardDropEventType, Record<Rarity, number>> = {
  checklist_complete: { Common: 60, Rare: 30, Epic: 9, Legendary: 1 },
  teach_back_pass: { Common: 30, Rare: 40, Epic: 25, Legendary: 5 },
  streak_milestone: { Common: 0, Rare: 30, Epic: 45, Legendary: 25 },
  checkin_answered: { Common: 75, Rare: 20, Epic: 4, Legendary: 1 },
  boss_fight_revision_complete: { Common: 20, Rare: 40, Epic: 30, Legendary: 10 },
  coop_session: { Common: 15, Rare: 40, Epic: 35, Legendary: 10 },
};

export const RARITY_ORDER: readonly Rarity[] = ["Common", "Rare", "Epic", "Legendary"];

export const RARITY_HP: Record<Rarity, number> = {
  Common: 35,
  Rare: 55,
  Epic: 80,
  Legendary: 100,
};

/* ------------------------------- check-ins ------------------------------- */

export const CHECKIN_CONFIG = {
  intervals: [1, 3, 5, 10, 15] as const,
  defaultMinutes: 5,
  /** Unchecked checklist nudge cadence. */
  checklistNudgeMs: 5 * 60 * 1000,
  /** Teach Back prompt after all steps are checked / timer completes. */
  teachBackPromptDelayMs: 30 * 1000,
  /** Hard cap for the persisted transcript. */
  transcriptCap: 100,
  /** How often the foreground scheduler looks for due triggers. */
  tickMs: 1000,
} as const;

/* --------------------------- voice and persona --------------------------- */

export const ROAST_TIERS: ReadonlyArray<{ id: RoastTier; label: string; hint: string }> = [
  { id: "clean", label: "Clean", hint: "Zero swears (default)" },
  { id: "mild", label: "Mild / Spicy", hint: "Mild Gen Z + Hyderabadi gaali OK" },
  { id: "unfiltered", label: "Unfiltered", hint: "Mild profanity OK — never slurs or attacks" },
];
export const DEFAULT_ROAST_TIER: RoastTier = "clean";

export const PERSONAS: Record<Character, { id: string; label: string; description: string }> = {
  male: {
    id: "sharp_funny",
    label: "Male bot · sharp & funny",
    description: "Sharper, funnier roasts — quick wit, never cruel.",
  },
  female: {
    id: "supportive_tough_love",
    label: "Female bot · tough-love hype",
    description: "Supportive tough-love hype — warm but firm.",
  },
};

export function personaFor(character: Character): string {
  return PERSONAS[character].id;
}

/**
 * Bulbul v4 Flash persona speaker IDs from docs.sarvam.ai
 * (text-to-speech voices / best-practices). Never guessed:
 *   _enhi_ personas for code-mixed Hyderabadi / Hinglish
 *   _hi_   personas for Hindi, _en_ personas for English
 */
export const SPEAKERS: Record<Character, Record<Language, string>> = {
  male: {
    hyderabadi: "sunny_enhi_customer",
    hinglish: "sunny_enhi_customer",
    hindi: "shubh_hi_customer",
    english: "shubh_en_recovery",
    kannada: "shubh_enhi_companion",
    malayalam: "shubh_enhi_companion",
    telugu: "shubh_enhi_companion",
  },
  female: {
    hyderabadi: "simran_enhi_customer",
    hinglish: "simran_enhi_customer",
    hindi: "aparna_hi_customer",
    english: "aparna_en_companion",
    kannada: "sanchita_en_companion",
    malayalam: "sanchita_en_companion",
    telugu: "sanchita_en_companion",
  },
};

export const VALID_SPEAKERS: readonly string[] = [
  ...new Set([...Object.values(SPEAKERS.male), ...Object.values(SPEAKERS.female)]),
];

export function speakerFor(character: Character, language: Language): string {
  return SPEAKERS[character][language];
}

/* ----------------------------- customisation ----------------------------- */

export type GlassesStyle = "none" | "round" | "shades";
export type ThemeId = "midnight" | "neon" | "sunset";

export interface BotCustomization {
  glasses: GlassesStyle;
  headphones: boolean;
  hoodie: boolean;
  auraColor: string;
}

export const GLASSES_OPTIONS: ReadonlyArray<{ id: GlassesStyle; label: string }> = [
  { id: "none", label: "None" },
  { id: "round", label: "Round" },
  { id: "shades", label: "Shades" },
];

export const AURA_COLORS: readonly string[] = ["#ffd23f", "#3dffa8", "#6bd6ff", "#ff3fa4", "#b084ff"];

export const DEFAULT_BOT_CUSTOMIZATION: BotCustomization = {
  // Defaults preserve LOCKY's signature look (gold-framed shades + headphones).
  glasses: "shades",
  headphones: true,
  hoodie: false,
  auraColor: "#ffd23f",
};

export const THEMES: ReadonlyArray<{ id: ThemeId; label: string }> = [
  { id: "midnight", label: "Midnight" },
  { id: "neon", label: "Neon" },
  { id: "sunset", label: "Sunset" },
];

/** Customisation is editable only while Performative (mid) or Locked-In (good). */
export function customizationAccess(tier: Tier): { editable: boolean; reason: string | null } {
  if (tier === "bad") {
    return {
      editable: false,
      reason: "Cooked bots can't dress up — finish a Lock In session to unlock customisation.",
    };
  }
  return { editable: true, reason: null };
}

/* ------------------------------- deep links ------------------------------ */

export type FocusTarget = "task" | "teachback" | "checkin";

export function deepLinkFor(target: FocusTarget): string {
  return `?tab=lockin&focus=${target}`;
}

export function parseFocusTarget(search: string): FocusTarget | null {
  const value = new URLSearchParams(search).get("focus");
  return value === "task" || value === "teachback" || value === "checkin" ? value : null;
}
