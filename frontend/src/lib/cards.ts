/**
 * Central card-drop rules engine & Collectible Catalog (30 unique cards across Series 1 & Series 2).
 *
 * Every drop event is keyed by a unique event id; awards are idempotent so reloading
 * or re-processing the same event can never duplicate a card in the binder.
 */
import {
  CARD_RULES,
  RARITY_HP,
  RARITY_ORDER,
  type BotCustomization,
  type CardDropEventType,
} from "./config";
import type { Card, Character, Rarity, Tier } from "../types";

export interface CardDropEvent {
  /** Stable unique key, e.g. "checklist:<planAt>", "streak:3", "teachback:<planAt>". */
  id: string;
  type: CardDropEventType;
  at: number;
  tier: Tier;
  character: Character;
  /** When true, drops pull from the full 30-card catalog using event & rarity affinity. */
  useCatalog?: boolean;
}

export interface CardAward {
  eventId: string;
  card: Card;
}

export interface AwardResult {
  award: CardAward | null;
  awardedIds: string[];
}

export type CardSeries = 1 | 2;

export interface CardTemplate {
  catalogId: string;
  seriesNumber: number;
  series: CardSeries;
  emblem: string;
  name: string;
  character: Character;
  tier: Tier;
  baseRarity: Rarity;
  type: string;
  moves: readonly [string, string, string];
  tagline: string;
  unlockHint: string;
  /** Drop triggers that have higher affinity for pulling this card. */
  preferredEvents: readonly CardDropEventType[];
  /** Distinct wardrobe styling rendered on this card's Mascot artwork. */
  look: BotCustomization;
  isCore?: boolean;
}

export type CardSortMode = "newest" | "rarity" | "hp" | "series";

export interface CardFilterOptions {
  rarity?: Rarity | "all";
  tier?: Tier | "all";
  series?: CardSeries | "all";
  query?: string;
  sort?: CardSortMode;
}

export interface CollectionStats {
  totalOwned: number;
  uniqueOwned: number;
  catalogTotal: number;
  completionPct: number;
  byRarity: Record<Rarity, number>;
  bySeries: Record<CardSeries, { unique: number; total: number }>;
  countsByCatalogId: Record<string, number>;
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

const CORE_TAGLINES: Record<Character, Record<Tier, string>> = {
  male: {
    bad: "Three hours of 'about to start' and zero lines written.",
    mid: "Color-coded the desk, opened 14 tabs, still dodging step one.",
    good: "Phone out of reach. Deep work engaged. Pure execution.",
  },
  female: {
    bad: "Bestie the reels can wait — your deadline literally cannot.",
    mid: "Iced coffee acquired, playlist curated, now actually open the doc.",
    good: "Zero excuses, spotless checklist, unmatched main-character aura.",
  },
};

/**
 * 30 Collectible Cards across Series 1 (#01–#18 Core & Focus) and
 * Series 2 (#19–#30 Squad, Kitchen & Hustle).
 */
export const CARD_CATALOG: readonly CardTemplate[] = [
  /* ===================== SERIES 1: CORE & FOCUS (#01 - #18) ===================== */
  {
    catalogId: "core-cooked-bot",
    seriesNumber: 1,
    series: 1,
    emblem: "🔥",
    name: "Cooked Bot",
    character: "male",
    tier: "bad",
    baseRarity: "Common",
    type: "Chaos",
    moves: ["Larp Callout", "Doomscroll Detector", "Reality Check"],
    tagline: CORE_TAGLINES.male.bad,
    unlockHint: "Drop while in Cooked state (momentum < 28)",
    preferredEvents: ["checkin_answered", "checklist_complete"],
    look: { glasses: "shades", headphones: true, hoodie: true, auraColor: "#ffd23f" },
    isCore: true,
  },
  {
    catalogId: "core-girlllll",
    seriesNumber: 2,
    series: 1,
    emblem: "💀",
    name: "Girlllll",
    character: "female",
    tier: "bad",
    baseRarity: "Common",
    type: "Chaos",
    moves: ["Larp Callout", "Doomscroll Detector", "Reality Check"],
    tagline: CORE_TAGLINES.female.bad,
    unlockHint: "Drop with Female bot in Cooked state",
    preferredEvents: ["checkin_answered", "checklist_complete"],
    look: { glasses: "shades", headphones: true, hoodie: true, auraColor: "#ff3fa4" },
    isCore: true,
  },
  {
    catalogId: "core-performative-bot",
    seriesNumber: 3,
    series: 1,
    emblem: "🎭",
    name: "Performative Bot",
    character: "male",
    tier: "mid",
    baseRarity: "Rare",
    type: "Showbiz",
    moves: ["Fake Busy", "Aesthetic Plan", "Coffee Boost"],
    tagline: CORE_TAGLINES.male.mid,
    unlockHint: "Complete a session or checklist in Performative state",
    preferredEvents: ["checklist_complete", "checkin_answered"],
    look: { glasses: "shades", headphones: true, hoodie: false, auraColor: "#ffd23f" },
    isCore: true,
  },
  {
    catalogId: "core-performative-girlie",
    seriesNumber: 4,
    series: 1,
    emblem: "🧋",
    name: "Performative Girlie",
    character: "female",
    tier: "mid",
    baseRarity: "Rare",
    type: "Showbiz",
    moves: ["Fake Busy", "Aesthetic Plan", "Coffee Boost"],
    tagline: CORE_TAGLINES.female.mid,
    unlockHint: "Complete a session with Female bot in Performative state",
    preferredEvents: ["checklist_complete", "checkin_answered"],
    look: { glasses: "round", headphones: true, hoodie: false, auraColor: "#ff3fa4" },
    isCore: true,
  },
  {
    catalogId: "core-locked-in-bot",
    seriesNumber: 5,
    series: 1,
    emblem: "🔒",
    name: "Locked In Bot",
    character: "male",
    tier: "good",
    baseRarity: "Epic",
    type: "Focus",
    moves: ["Deep Focus", "Aura Farm", "Lock In"],
    tagline: CORE_TAGLINES.male.good,
    unlockHint: "Reach Locked In state (momentum >= 72) and finish a drop",
    preferredEvents: ["checklist_complete", "streak_milestone"],
    look: { glasses: "shades", headphones: true, hoodie: false, auraColor: "#3dffa8" },
    isCore: true,
  },
  {
    catalogId: "core-girl-boss",
    seriesNumber: 6,
    series: 1,
    emblem: "👑",
    name: "Girl Boss",
    character: "female",
    tier: "good",
    baseRarity: "Legendary",
    type: "Focus",
    moves: ["Deep Focus", "Aura Farm", "Lock In"],
    tagline: CORE_TAGLINES.female.good,
    unlockHint: "Hit Locked In state with Female bot on a hot streak",
    preferredEvents: ["streak_milestone", "checklist_complete"],
    look: { glasses: "shades", headphones: false, hoodie: false, auraColor: "#ffd23f" },
    isCore: true,
  },
  {
    catalogId: "spec-doomscroll-gremlin",
    seriesNumber: 7,
    series: 1,
    emblem: "📱",
    name: "Doomscroll Gremlin",
    character: "male",
    tier: "bad",
    baseRarity: "Common",
    type: "Chaos",
    moves: ["Infinite Feed", "Tab Hoarder", "Battery 4%"],
    tagline: "Said 'just one more reel' three hours ago. Still horizontal.",
    unlockHint: "Survive a check-in or finish a task from a slump",
    preferredEvents: ["checkin_answered", "checklist_complete"],
    look: { glasses: "none", headphones: false, hoodie: true, auraColor: "#b084ff" },
  },
  {
    catalogId: "spec-kal-se-pakka",
    seriesNumber: 8,
    series: 1,
    emblem: "⏰",
    name: "Kal Se Pakka",
    character: "female",
    tier: "bad",
    baseRarity: "Common",
    type: "Chaos",
    moves: ["Snooze Loop", "Delulu Draft", "Midnight Regret"],
    tagline: "Tomorrow's timetable is already packed with pure vibes.",
    unlockHint: "Catch an excuse and finish your first step anyway",
    preferredEvents: ["checkin_answered", "checklist_complete"],
    look: { glasses: "round", headphones: false, hoodie: true, auraColor: "#6bd6ff" },
  },
  {
    catalogId: "spec-2am-sprinter",
    seriesNumber: 9,
    series: 1,
    emblem: "⚡",
    name: "2AM Panic Sprinter",
    character: "male",
    tier: "bad",
    baseRarity: "Rare",
    type: "Chaos",
    moves: ["Caffeine Surge", "Ctrl+S Spam", "Deadline Clutch"],
    tagline: "Submission closes in 47 minutes. Suddenly a 10x engineer.",
    unlockHint: "Finish a late focus timer or recover from a slump",
    preferredEvents: ["checklist_complete", "boss_fight_revision_complete"],
    look: { glasses: "round", headphones: true, hoodie: true, auraColor: "#ffd23f" },
  },
  {
    catalogId: "spec-notion-queen",
    seriesNumber: 10,
    series: 1,
    emblem: "📓",
    name: "Aesthetic Notion Queen",
    character: "female",
    tier: "mid",
    baseRarity: "Rare",
    type: "Showbiz",
    moves: ["Color Code", "Matcha Refill", "Template Rebuild"],
    tagline: "Built a museum-grade dashboard. Read zero syllabus pages.",
    unlockHint: "Complete a checklist while in Performative state",
    preferredEvents: ["checklist_complete", "checkin_answered"],
    look: { glasses: "round", headphones: false, hoodie: true, auraColor: "#b084ff" },
  },
  {
    catalogId: "spec-lofi-pretender",
    seriesNumber: 11,
    series: 1,
    emblem: "🎧",
    name: "Lo-Fi Pretender",
    character: "male",
    tier: "mid",
    baseRarity: "Rare",
    type: "Showbiz",
    moves: ["Playlist Curate", "Desk Tour", "Fake Pomodoro"],
    tagline: "10-hour anime study beats blasting; still sorting desktop icons.",
    unlockHint: "Clear a checklist or check-in during Performative state",
    preferredEvents: ["checkin_answered", "checklist_complete"],
    look: { glasses: "none", headphones: true, hoodie: true, auraColor: "#6bd6ff" },
  },
  {
    catalogId: "spec-checkin-survivor",
    seriesNumber: 12,
    series: 1,
    emblem: "✅",
    name: "Check-In Survivor",
    character: "female",
    tier: "mid",
    baseRarity: "Rare",
    type: "Showbiz",
    moves: ["Quick Pivot", "Grace Saver", "Honest Nod"],
    tagline: "Answered 'Have you started?' before the 2-minute grace ran out.",
    unlockHint: "Answer a foreground check-in before grace expires",
    preferredEvents: ["checkin_answered"],
    look: { glasses: "none", headphones: true, hoodie: false, auraColor: "#3dffa8" },
  },
  {
    catalogId: "spec-feynman-sensei",
    seriesNumber: 13,
    series: 1,
    emblem: "🧠",
    name: "Feynman Sensei",
    character: "male",
    tier: "good",
    baseRarity: "Epic",
    type: "Scholar",
    moves: ["Teach Back", "First Principles", "Zero Fluff"],
    tagline: "Explained the concept from scratch without peeking at notes once.",
    unlockHint: "Pass a Teach Back verification modal",
    preferredEvents: ["teach_back_pass"],
    look: { glasses: "round", headphones: false, hoodie: false, auraColor: "#6bd6ff" },
  },
  {
    catalogId: "spec-syllabus-slayer",
    seriesNumber: 14,
    series: 1,
    emblem: "🗡️",
    name: "Syllabus Slayer",
    character: "female",
    tier: "good",
    baseRarity: "Epic",
    type: "Scholar",
    moves: ["Chapter Sweep", "Recall Beam", "Active Notes"],
    tagline: "Turned a terrifying 40-page PDF into three crisp wins.",
    unlockHint: "Pass a Teach Back or clear a full study checklist",
    preferredEvents: ["teach_back_pass", "checklist_complete"],
    look: { glasses: "round", headphones: true, hoodie: false, auraColor: "#b084ff" },
  },
  {
    catalogId: "spec-boss-fight-victor",
    seriesNumber: 15,
    series: 1,
    emblem: "⚔️",
    name: "Boss Fight Victor",
    character: "male",
    tier: "good",
    baseRarity: "Epic",
    type: "Boss",
    moves: ["Critical Recall", "Exam Shield", "Final Polish"],
    tagline: "Walked into Boss Fight Revision and cleared it on round one.",
    unlockHint: "Clear a Boss Fight Revision challenge",
    preferredEvents: ["boss_fight_revision_complete"],
    look: { glasses: "shades", headphones: false, hoodie: true, auraColor: "#ff3fa4" },
  },
  {
    catalogId: "spec-streak-architect",
    seriesNumber: 16,
    series: 1,
    emblem: "🏗️",
    name: "Streak Architect",
    character: "female",
    tier: "good",
    baseRarity: "Epic",
    type: "Streak",
    moves: ["Momentum Stack", "Habit Lock", "Compound Aura"],
    tagline: "Three sessions deep without breaking the chain once.",
    unlockHint: "Hit a 3-session streak milestone",
    preferredEvents: ["streak_milestone", "boss_fight_revision_complete"],
    look: { glasses: "none", headphones: false, hoodie: true, auraColor: "#3dffa8" },
  },
  {
    catalogId: "spec-monk-sovereign",
    seriesNumber: 17,
    series: 1,
    emblem: "🧘",
    name: "Monk Mode Sovereign",
    character: "male",
    tier: "good",
    baseRarity: "Legendary",
    type: "Focus",
    moves: ["Deep Work Aura", "Zero Distraction", "God-Tier Ship"],
    tagline: "Phone in another room. 60 minutes untouched. Shipped ahead of time.",
    unlockHint: "Pull a Legendary on a streak milestone or Boss Fight",
    preferredEvents: ["streak_milestone", "boss_fight_revision_complete", "teach_back_pass"],
    look: { glasses: "none", headphones: true, hoodie: false, auraColor: "#ffd23f" },
  },
  {
    catalogId: "spec-main-character",
    seriesNumber: 18,
    series: 1,
    emblem: "✨",
    name: "Main Character Arc",
    character: "female",
    tier: "good",
    baseRarity: "Legendary",
    type: "Focus",
    moves: ["Crown Protocol", "100 Momentum", "Pure Hype"],
    tagline: "The roast bot ran out of insults and became your full-time hype squad.",
    unlockHint: "Pull a Legendary while Locked In with a streak active",
    preferredEvents: ["streak_milestone", "teach_back_pass", "boss_fight_revision_complete"],
    look: { glasses: "shades", headphones: true, hoodie: false, auraColor: "#ff3fa4" },
  },

  /* ============== SERIES 2: SQUAD, KITCHEN & HUSTLE (#19 - #30) ============== */
  {
    catalogId: "s2-coop-wingman",
    seriesNumber: 19,
    series: 2,
    emblem: "🤝",
    name: "Co-Op Wingman",
    character: "male",
    tier: "mid",
    baseRarity: "Rare",
    type: "Squad",
    moves: ["Room Invite", "Squad Sync", "Double Aura"],
    tagline: "Shared the room code and turned solo procrastination into a two-person sprint.",
    unlockHint: "Finish a checklist or session inside a Co-op Squad Room",
    preferredEvents: ["coop_session", "checklist_complete"],
    look: { glasses: "round", headphones: true, hoodie: true, auraColor: "#3dffa8" },
  },
  {
    catalogId: "s2-study-buddy-duo",
    seriesNumber: 20,
    series: 2,
    emblem: "👯",
    name: "Study Buddy Duo",
    character: "female",
    tier: "good",
    baseRarity: "Epic",
    type: "Squad",
    moves: ["Mirror Focus", "Hype Ping", "Zero Flake"],
    tagline: "Two timers ticking in sync — nobody dares check Instagram first.",
    unlockHint: "Complete a Co-op Lock In session with another person",
    preferredEvents: ["coop_session", "streak_milestone"],
    look: { glasses: "none", headphones: true, hoodie: true, auraColor: "#6bd6ff" },
  },
  {
    catalogId: "s2-midnight-chef",
    seriesNumber: 21,
    series: 2,
    emblem: "👨‍🍳",
    name: "Midnight Chef",
    character: "male",
    tier: "good",
    baseRarity: "Rare",
    type: "Kitchen",
    moves: ["Mise En Place", "Spice Bloom", "No Takeout"],
    tagline: "Asked the agent for a cooking plan and actually cooked dinner instead of doomscrolling delivery apps.",
    unlockHint: "Complete a cooking plan or checklist drop",
    preferredEvents: ["checklist_complete", "coop_session"],
    look: { glasses: "none", headphones: false, hoodie: true, auraColor: "#ffd23f" },
  },
  {
    catalogId: "s2-biryani-after-shipping",
    seriesNumber: 22,
    series: 2,
    emblem: "🍛",
    name: "Biryani After Shipping",
    character: "female",
    tier: "good",
    baseRarity: "Epic",
    type: "Kitchen",
    moves: ["Dum Timer", "Saffron Aura", "Victory Feast"],
    tagline: "Shipped the task, nailed the 30-min Hyderabadi cooking plan, plated pure excellence.",
    unlockHint: "Complete a session or Agentic cooking plan in Locked In state",
    preferredEvents: ["checklist_complete", "teach_back_pass", "coop_session"],
    look: { glasses: "round", headphones: false, hoodie: true, auraColor: "#ff3fa4" },
  },
  {
    catalogId: "s2-nudge-commander",
    seriesNumber: 23,
    series: 2,
    emblem: "📣",
    name: "Nudge Commander",
    character: "male",
    tier: "mid",
    baseRarity: "Rare",
    type: "Squad",
    moves: ["Roast Ping", "Phone Check", "Timer Rally"],
    tagline: "Sent one squad nudge and got three friends off reels in 4 seconds.",
    unlockHint: "Nudge a friend and complete a Co-op Squad session",
    preferredEvents: ["coop_session", "checkin_answered"],
    look: { glasses: "shades", headphones: false, hoodie: true, auraColor: "#ff3fa4" },
  },
  {
    catalogId: "s2-accountability-twin",
    seriesNumber: 24,
    series: 2,
    emblem: "🪞",
    name: "Accountability Twin",
    character: "female",
    tier: "mid",
    baseRarity: "Common",
    type: "Squad",
    moves: ["Parallel Sprint", "Check-In Echo", "Honest Log"],
    tagline: "Body-doubling unlocked — both checklists moving like clockwork.",
    unlockHint: "Join or host a Co-op room and finish a checklist",
    preferredEvents: ["coop_session", "checkin_answered"],
    look: { glasses: "shades", headphones: true, hoodie: true, auraColor: "#b084ff" },
  },
  {
    catalogId: "s2-tab-exterminator",
    seriesNumber: 25,
    series: 2,
    emblem: "🧹",
    name: "Tab Exterminator",
    character: "male",
    tier: "good",
    baseRarity: "Rare",
    type: "Focus",
    moves: ["Ctrl+W Sweep", "RAM Freed", "Single Window"],
    tagline: "Closed 47 browser tabs without crying. Brain instantly doubled in FPS.",
    unlockHint: "Clear a full Lock In checklist without pausing",
    preferredEvents: ["checklist_complete", "checkin_answered"],
    look: { glasses: "shades", headphones: false, hoodie: false, auraColor: "#6bd6ff" },
  },
  {
    catalogId: "s2-deadline-ninja",
    seriesNumber: 26,
    series: 2,
    emblem: "🥷",
    name: "Deadline Ninja",
    character: "female",
    tier: "bad",
    baseRarity: "Common",
    type: "Chaos",
    moves: ["Last-Minute Clutch", "Silent Grind", "Zero Excuse"],
    tagline: "Started dangerously late, still landed the commit at 11:58 PM.",
    unlockHint: "Answer a check-in or survive a Boss Fight from a slump",
    preferredEvents: ["checkin_answered", "boss_fight_revision_complete"],
    look: { glasses: "none", headphones: true, hoodie: true, auraColor: "#ff3fa4" },
  },
  {
    catalogId: "s2-hydration-hero",
    seriesNumber: 27,
    series: 2,
    emblem: "💧",
    name: "Hydration Hero",
    character: "female",
    tier: "mid",
    baseRarity: "Common",
    type: "Wellness",
    moves: ["Water Break", "Posture Reset", "Fresh Eyes"],
    tagline: "Drank actual water instead of a fourth iced espresso. Aura stabilized.",
    unlockHint: "Check off your Pre-Flight or Lock In checklist items",
    preferredEvents: ["checkin_answered", "checklist_complete"],
    look: { glasses: "none", headphones: false, hoodie: false, auraColor: "#6bd6ff" },
  },
  {
    catalogId: "s2-agentic-architect",
    seriesNumber: 28,
    series: 2,
    emblem: "🤖",
    name: "Agentic Architect",
    character: "male",
    tier: "good",
    baseRarity: "Epic",
    type: "Agent",
    moves: ["Voice To Plan", "Auto Timer", "Zero Friction"],
    tagline: "Spoke the goal out loud, let the agent assemble the steps, and pressed Start in 3 seconds.",
    unlockHint: "Launch an Agentic Plan or pass a Teach Back",
    preferredEvents: ["teach_back_pass", "checklist_complete", "boss_fight_revision_complete"],
    look: { glasses: "round", headphones: true, hoodie: false, auraColor: "#b084ff" },
  },
  {
    catalogId: "s2-squad-sovereign",
    seriesNumber: 29,
    series: 2,
    emblem: "🏆",
    name: "Squad Sovereign",
    character: "male",
    tier: "good",
    baseRarity: "Legendary",
    type: "Squad",
    moves: ["Co-Op Crown", "Squad Aura x2", "Unbreakable Pact"],
    tagline: "Led a Co-op Lock In room to 100% checklist completion without a single flake.",
    unlockHint: "Pull a Legendary during a Co-op Squad session or streak milestone",
    preferredEvents: ["coop_session", "streak_milestone"],
    look: { glasses: "shades", headphones: true, hoodie: true, auraColor: "#ffd23f" },
  },
  {
    catalogId: "s2-sarvam-grandmaster",
    seriesNumber: 30,
    series: 2,
    emblem: "💎",
    name: "Sarvam Grandmaster",
    character: "female",
    tier: "good",
    baseRarity: "Legendary",
    type: "Mythic",
    moves: ["105B Insight", "Saaras Flow", "Bulbul Hype"],
    tagline: "Mastered voice plans, Teach Back, Boss Fights, and Co-op sprints. Peak Lock In.",
    unlockHint: "Pull a Legendary on a streak milestone, Boss Fight, or Co-op session",
    preferredEvents: ["streak_milestone", "boss_fight_revision_complete", "coop_session", "teach_back_pass"],
    look: { glasses: "round", headphones: true, hoodie: true, auraColor: "#3dffa8" },
  },
];

export const CATALOG_SIZE = CARD_CATALOG.length;

const RARITY_RANK: Record<Rarity, number> = {
  Common: 0,
  Rare: 1,
  Epic: 2,
  Legendary: 3,
};

/** Resolve a CardTemplate by catalogId or fallback to name+character match for legacy cards. */
export function findCatalogTemplate(
  card: Pick<Card, "catalogId" | "name" | "character" | "tier">,
): CardTemplate | undefined {
  if (card.catalogId) {
    const exact = CARD_CATALOG.find((t) => t.catalogId === card.catalogId);
    if (exact) return exact;
  }
  const byName = CARD_CATALOG.find((t) => t.name === card.name && t.character === card.character);
  if (byName) return byName;
  return CARD_CATALOG.find((t) => t.isCore && t.character === card.character && t.tier === card.tier);
}

/** Build a Card object directly from a catalog template (useful for seeding/previews). */
export function cardFromTemplate(
  template: CardTemplate,
  opts: { id?: string; rarity?: Rarity; earnedAt?: number; eventType?: CardDropEventType } = {},
): Card {
  const rarity = opts.rarity ?? template.baseRarity;
  return {
    id: opts.id ?? `seed:${template.catalogId}`,
    catalogId: template.catalogId,
    seriesNumber: template.seriesNumber,
    series: template.series,
    emblem: template.emblem,
    name: template.name,
    character: template.character,
    tier: template.tier,
    rarity,
    hp: RARITY_HP[rarity],
    type: template.type,
    moves: [...template.moves],
    tagline: template.tagline,
    unlockHint: template.unlockHint,
    eventType: opts.eventType,
    earnedAt: opts.earnedAt ?? Date.now(),
  };
}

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

/**
 * Pick a catalog template tailored to the event type, rarity, tier, and character,
 * with a strong bias toward unowned cards so collectors make steady progress toward 30/30.
 */
export function pickCatalogTemplate(
  event: CardDropEvent,
  rarity: Rarity,
  rng: () => number,
  ownedCatalogIds: ReadonlySet<string> = new Set(),
): CardTemplate {
  const scored = CARD_CATALOG.map((tpl) => {
    let weight = 1;
    if (tpl.preferredEvents.includes(event.type)) weight += 6;
    if (tpl.character === event.character) weight += 3;
    if (tpl.tier === event.tier) weight += 3;
    if (tpl.baseRarity === rarity) weight += 4;
    if (!tpl.isCore && event.type !== "checklist_complete") weight += 2;
    if (!ownedCatalogIds.has(tpl.catalogId)) weight *= 2.0;
    return { tpl, weight };
  });

  const total = scored.reduce((sum, item) => sum + item.weight, 0);
  let roll = Math.min(0.999999, Math.max(0, rng())) * total;
  for (const item of scored) {
    roll -= item.weight;
    if (roll < 0) return item.tpl;
  }
  return scored[scored.length - 1].tpl;
}

export function evaluateCardDrop(
  event: CardDropEvent,
  awardedIds: readonly string[],
  rng: () => number = Math.random,
  ownedCatalogIds: ReadonlySet<string> = new Set(),
): CardAward | null {
  if (!event.id || awardedIds.includes(event.id)) return null;
  const weights = CARD_RULES[event.type];
  if (!weights) return null;
  const rarity = pickRarity(weights, rng);

  if (event.useCatalog) {
    const tpl = pickCatalogTemplate(event, rarity, rng, ownedCatalogIds);
    return {
      eventId: event.id,
      card: cardFromTemplate(tpl, {
        id: `drop:${event.id}`,
        rarity,
        earnedAt: event.at,
        eventType: event.type,
      }),
    };
  }

  const coreTpl = CARD_CATALOG.find((t) => t.isCore && t.character === event.character && t.tier === event.tier);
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
    ...(coreTpl
      ? {
          catalogId: coreTpl.catalogId,
          seriesNumber: coreTpl.seriesNumber,
          series: coreTpl.series,
          emblem: coreTpl.emblem,
          tagline: coreTpl.tagline,
          unlockHint: coreTpl.unlockHint,
          eventType: event.type,
        }
      : {}),
  };
  return { eventId: event.id, card };
}

/** Idempotent award: returns the award (or null if already awarded) plus the next id set. */
export function awardCard(
  event: CardDropEvent,
  awardedIds: readonly string[],
  rng: () => number = Math.random,
  ownedCatalogIds: ReadonlySet<string> = new Set(),
): AwardResult {
  const award = evaluateCardDrop(event, awardedIds, rng, ownedCatalogIds);
  if (!award) return { award: null, awardedIds: [...awardedIds] };
  return { award, awardedIds: [...awardedIds, event.id] };
}

/** Compute collection progress, per-rarity counts, and Series 1 / Series 2 completion. */
export function getCollectionStats(cards: readonly Card[]): CollectionStats {
  const byRarity: Record<Rarity, number> = { Common: 0, Rare: 0, Epic: 0, Legendary: 0 };
  const countsByCatalogId: Record<string, number> = {};

  for (const card of cards) {
    byRarity[card.rarity] = (byRarity[card.rarity] ?? 0) + 1;
    const tpl = findCatalogTemplate(card);
    if (tpl) {
      countsByCatalogId[tpl.catalogId] = (countsByCatalogId[tpl.catalogId] ?? 0) + 1;
    }
  }

  const s1Templates = CARD_CATALOG.filter((t) => t.series === 1);
  const s2Templates = CARD_CATALOG.filter((t) => t.series === 2);
  const s1Unique = s1Templates.filter((t) => countsByCatalogId[t.catalogId] > 0).length;
  const s2Unique = s2Templates.filter((t) => countsByCatalogId[t.catalogId] > 0).length;

  const uniqueOwned = Object.keys(countsByCatalogId).length;
  const completionPct = CATALOG_SIZE > 0 ? Math.round((uniqueOwned / CATALOG_SIZE) * 100) : 0;

  return {
    totalOwned: cards.length,
    uniqueOwned,
    catalogTotal: CATALOG_SIZE,
    completionPct,
    byRarity,
    bySeries: {
      1: { unique: s1Unique, total: s1Templates.length },
      2: { unique: s2Unique, total: s2Templates.length },
    },
    countsByCatalogId,
  };
}

/** Filter and sort collected binder cards without mutating the input array. */
export function filterCards(cards: readonly Card[], options: CardFilterOptions = {}): Card[] {
  const rarity = options.rarity ?? "all";
  const tier = options.tier ?? "all";
  const series = options.series ?? "all";
  const query = (options.query ?? "").trim().toLowerCase();
  const sort = options.sort ?? "newest";

  const filtered = cards.filter((c) => {
    if (rarity !== "all" && c.rarity !== rarity) return false;
    if (tier !== "all" && c.tier !== tier) return false;
    const tpl = findCatalogTemplate(c);
    const cardSeries = c.series ?? tpl?.series ?? 1;
    if (series !== "all" && cardSeries !== series) return false;
    if (query) {
      const hay = [c.name, c.type, ...c.moves, c.tagline ?? tpl?.tagline ?? "", c.unlockHint ?? tpl?.unlockHint ?? ""]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (sort === "rarity") {
      const diff = RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity];
      if (diff !== 0) return diff;
      return b.hp - a.hp;
    }
    if (sort === "hp") {
      const diff = b.hp - a.hp;
      if (diff !== 0) return diff;
      return RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity];
    }
    if (sort === "series") {
      const sa = a.seriesNumber ?? findCatalogTemplate(a)?.seriesNumber ?? 99;
      const sb = b.seriesNumber ?? findCatalogTemplate(b)?.seriesNumber ?? 99;
      if (sa !== sb) return sa - sb;
      return b.earnedAt - a.earnedAt;
    }
    return b.earnedAt - a.earnedAt;
  });
}
