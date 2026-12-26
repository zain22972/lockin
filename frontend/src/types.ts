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
  /** Optional structured prep / ingredients list (populated by Agentic Plan Builder). */
  prep_label?: string;
  prep_items?: string[];
  plan_title?: string;
  recommended_timer_minutes?: number;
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

export type DocAiOutputFormat = "md" | "html" | "json";
export type DocAiContentType = "printed" | "handwritten" | "mixed";

export interface DocAiParseResponse {
  job_id: string;
  run_id?: string | null;
  status: string;
  filename: string;
  language: string;
  output_format: DocAiOutputFormat;
  content_type: DocAiContentType;
  model: string;
  endpoint: string;
  source: string;
  skeleton: boolean;
  markdown?: string;
  blocks?: DocAiBlock[];
  checklist_steps?: string[];
  suggested_task?: string;
  pages?: number;
  word_count?: number;
  /** Token budget: pages actually sent to Sarvam Vision vs pages in the file. */
  pages_total?: number;
  pages_sent?: number;
  truncated?: boolean;
  text_kept_chars?: number;
  text_dropped_chars?: number;
  est_tokens?: number;
  cached?: boolean;
  usage?: { pages_total?: number; pages_sent?: number; est_tokens?: number; credits_spent?: number };
}

export interface DocAiStatusResponse {
  job_id: string;
  status: string;
  pipeline: string;
  model: string;
  created_at?: string | null;
  updated_at?: string | null;
  usage: Record<string, unknown>;
  documents: Array<Record<string, unknown>>;
  source: string;
  skeleton: boolean;
}

export interface DocAiBlock {
  block_id?: string;
  label?: string;
  text: string;
  reading_order?: number;
}

export interface DocAiResultsResponse {
  job_id: string;
  status: string;
  type: string;
  output_format: DocAiOutputFormat;
  model: string;
  filename: string;
  markdown: string;
  blocks: DocAiBlock[];
  checklist_steps?: string[];
  suggested_task: string;
  pages?: number;
  word_count?: number;
  source: string;
  skeleton: boolean;
}

export interface AgentStatusResponse {
  platform: string;
  configured: boolean;
  mode: string;
  missing_env: string[];
  auth_header: string;
  python_sdk: string;
  web_sdk: string;
  embed_widget: string;
  models: Record<string, string>;
  service_urls: Record<string, string>;
  skeleton: boolean;
}

export interface AgentBlueprintResponse {
  agent_name: string;
  platform: string;
  persona: string;
  character: Character;
  language: Language;
  language_code: string;
  initial_language_name: string;
  roast_tier: RoastTier;
  speaker: string;
  greeting: string;
  system_prompt: string;
  tools: Array<{ name: string; description: string; parameters: Record<string, string> }>;
  models: Record<string, string>;
  python_sdk_snippet: string;
  skeleton: boolean;
}

export interface AgentSessionResponse {
  session_id: string;
  status: string;
  configured: boolean;
  missing_env: string[];
  sdk_package: string;
  interaction_config: Record<string, unknown>;
  preview_transcript: Array<{ role: string; text: string }>;
  source: string;
  skeleton: boolean;
}

export type PlanCategory = "cooking" | "study" | "coding" | "writing" | "fitness" | "errand" | "general";

export interface AgentPlanAction {
  tool: string;
  label: string;
  args: Record<string, unknown>;
}

export interface AgentPlanResponse {
  plan_id: string;
  utterance: string;
  title: string;
  category: PlanCategory;
  agent_reply: string;
  prep_label: string;
  prep_items: string[];
  steps: string[];
  first_step_done: string;
  recommended_timer_minutes: number;
  agent_actions: AgentPlanAction[];
  language: Language;
  source: string;
}

export interface CoopMember {
  id: string;
  name: string;
  is_host: boolean;
  is_demo: boolean;
  character: Character;
  tier: Tier;
  score: number;
  task: string;
  steps_done: number;
  steps_total: number;
  timer_phase: "idle" | "running" | "paused" | "completed";
  updated_at: string;
}

export interface CoopNudge {
  id: string;
  sender: string;
  text: string;
  kind: string;
  at: string;
}

export interface CoopRoomResponse {
  code: string;
  member_id?: string;
  created_at: string;
  updated_at: string;
  members: CoopMember[];
  member_count: number;
  squad_aura: number;
  nudges: CoopNudge[];
}

export type PrismCardBoost = "standard" | "rare_boost" | "epic_boost";

export interface PrismJudgeResponse {
  model: string;
  endpoint: string;
  language: Language;
  mode: "teach_back" | "excuse";
  pass_teach_back: boolean;
  mastery_prob: number;
  mastery_pct: number;
  excuse_prob: number;
  excuse_detected: boolean;
  card_boost: PrismCardBoost;
  boost_probabilities: Record<string, number>;
  reason: string;
  source: string;
}

export interface MayuraTranslateResponse {
  translated_text: string;
  source_language_code: string;
  target_language_code: string;
  target_language: Language;
  model: string;
  endpoint: string;
  request_id?: string | null;
  source: string;
}

export interface MayuraTranslateBatchResponse {
  translations: string[];
  target_language: Language;
  target_language_code: string;
  model: string;
  endpoint: string;
  source: string;
}

export interface DictateCorrection {
  heard: string;
  wrote: string;
  source: string;
}

export interface DictateCleanResponse {
  model: string;
  endpoint: string;
  language: Language;
  language_code: string;
  transcript: string;
  clean_markdown: string;
  checklist_steps: string[];
  suggested_task: string;
  corrections: DictateCorrection[];
  degraded?: string | null;
  source: string;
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
  /** Optional Series 1 catalog metadata (backward-compatible with stored v2 cards). */
  catalogId?: string;
  seriesNumber?: number;
  series?: 1 | 2;
  emblem?: string;
  tagline?: string;
  unlockHint?: string;
  eventType?: string;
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

/** GET/POST /visits — privacy-safe page-view counter (no cookies, no IPs). */
export interface VisitStats {
  total_views: number;
  unique_visitors: number;
  today_views: number;
  last_7_days: { date: string; views: number }[];
}
