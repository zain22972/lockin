/**
 * LOCK IN — the single typed, versioned localStorage module.
 *
 * Every persisted slice goes through here: schema validation, migration from the v1
 * keys (lockin_progress_v1, lockin_reminders_v1, lockin_reminders_history_v1) and safe
 * fallbacks when storage is unavailable, full or corrupted. New keys are wrapped as
 * { version: 2, data } so future migrations can branch on the stored version.
 */
import {
  AURA_COLORS,
  CHECKIN_CONFIG,
  CUSTOM_TIMER_MAX,
  CUSTOM_TIMER_MIN,
  DEFAULT_BOT_CUSTOMIZATION,
  DEFAULT_ROAST_TIER,
  DEFAULT_TIMER_MINUTES,
  GLASSES_OPTIONS,
  THEMES,
  type BotCustomization,
  type GlassesStyle,
  type ThemeId,
} from "./config";
import { DEFAULT_LANGUAGE, normalizeLanguage } from "./language";
import { createMomentum, type MomentumEvent, type MomentumState, type PendingPenalty } from "./momentum";
import {
  DEFAULT_SETTINGS as DEFAULT_REMINDER_SETTINGS,
  sanitizeSettings as sanitizeReminderSettings,
  type ReminderSettings,
} from "./notifications";
import type { TranscriptEntry, TranscriptKind } from "./transcript";
import type { Card, Character, Language, Progress, Rarity, RoastTier, Tier } from "../types";

export const STORAGE_VERSION = 2;

export const STORAGE_KEYS = {
  progress: "lockin_v2_progress",
  settings: "lockin_v2_settings",
  bots: "lockin_v2_bots",
  momentum: "lockin_v2_momentum",
  transcript: "lockin_v2_transcript",
  awarded: "lockin_v2_awarded",
  reminders: "lockin_reminders_v1",
  reminderHistory: "lockin_reminders_history_v1",
} as const;

/** Legacy v1 key holding the raw progress object (read once during migration). */
export const LEGACY_PROGRESS_KEY = "lockin_progress_v1";

/**
 * Keys that mean a visitor has real LOCK IN state on this browser. Visitor-counter ids,
 * visit markers and the onboarding flag itself are deliberately excluded.
 */
const RETURNING_STATE_KEYS = [
  STORAGE_KEYS.progress,
  STORAGE_KEYS.settings,
  STORAGE_KEYS.bots,
  STORAGE_KEYS.momentum,
  STORAGE_KEYS.transcript,
  STORAGE_KEYS.awarded,
  STORAGE_KEYS.reminders,
  STORAGE_KEYS.reminderHistory,
  LEGACY_PROGRESS_KEY,
  "lockin_ledger_v1",
  "lockin_timer_v1",
  "lockin_coop_room_v1",
] as const;

/** True when this browser already has saved progress/settings/timer/squad data. */
export function hasSavedLockInData(storage: StorageLike | null = defaultStorage()): boolean {
  if (!storage) return false;
  for (const key of RETURNING_STATE_KEYS) {
    try {
      if (storage.getItem(key) !== null) return true;
    } catch {
      return false;
    }
  }
  return false;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function defaultStorage(): StorageLike | null {
  try {
    if (typeof localStorage !== "undefined" && localStorage) return localStorage;
  } catch {
    /* blocked storage */
  }
  return null;
}

interface Envelope<T> {
  version: number;
  data: T;
}

function writeEnvelope<T>(storage: StorageLike | null, key: string, data: T): void {
  if (!storage) return;
  try {
    const env: Envelope<T> = { version: STORAGE_VERSION, data };
    storage.setItem(key, JSON.stringify(env));
  } catch {
    /* storage full/blocked: keep working in memory */
  }
}

/* ------------------------------ app settings ----------------------------- */

export interface AppSettings {
  language: Language;
  character: Character;
  roastTier: RoastTier;
  theme: ThemeId;
  checkInMinutes: number;
  timerMinutes: number;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  language: DEFAULT_LANGUAGE,
  character: "male",
  roastTier: DEFAULT_ROAST_TIER,
  theme: "midnight",
  checkInMinutes: CHECKIN_CONFIG.defaultMinutes,
  timerMinutes: DEFAULT_TIMER_MINUTES,
};

const TIERS: readonly Tier[] = ["good", "mid", "bad"];
const ROAST_TIERS: readonly RoastTier[] = ["clean", "mild", "unfiltered"];
const RARITIES: readonly Rarity[] = ["Common", "Rare", "Epic", "Legendary"];
const KINDS: readonly TranscriptKind[] = ["user_prompt", "voice_task", "bot_reply", "excuse_caught", "system"];

function isRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

function asString(v: unknown, fallback: string): string {
  return typeof v === "string" ? v : fallback;
}

function asCount(v: unknown, fallback = 0): number {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback;
}

export function sanitizeAppSettings(raw: unknown): AppSettings {
  const src = isRecord(raw) ? raw : {};
  const theme = typeof src.theme === "string" && THEMES.some((t) => t.id === src.theme) ? (src.theme as ThemeId) : DEFAULT_APP_SETTINGS.theme;
  const roastTier = typeof src.roastTier === "string" && ROAST_TIERS.includes(src.roastTier as RoastTier) ? (src.roastTier as RoastTier) : DEFAULT_APP_SETTINGS.roastTier;
  const checkIn = typeof src.checkInMinutes === "number" && Number.isFinite(src.checkInMinutes) && src.checkInMinutes >= 1 && src.checkInMinutes <= 120
    ? Math.round(src.checkInMinutes)
    : DEFAULT_APP_SETTINGS.checkInMinutes;
  const timerMinutes = typeof src.timerMinutes === "number" && Number.isInteger(src.timerMinutes) && src.timerMinutes >= CUSTOM_TIMER_MIN && src.timerMinutes <= CUSTOM_TIMER_MAX
    ? src.timerMinutes
    : DEFAULT_APP_SETTINGS.timerMinutes;
  return {
    language: normalizeLanguage(src.language),
    character: src.character === "female" ? "female" : "male",
    roastTier,
    theme,
    checkInMinutes: checkIn,
    timerMinutes,
  };
}

/* ------------------------------ bot wardrobe ----------------------------- */

export type BotWardrobe = Record<Character, BotCustomization>;

function sanitizeCustomization(raw: unknown): BotCustomization {
  const src = isRecord(raw) ? raw : {};
  const glassesOk = typeof src.glasses === "string" && GLASSES_OPTIONS.some((g) => g.id === src.glasses);
  return {
    glasses: glassesOk ? (src.glasses as GlassesStyle) : DEFAULT_BOT_CUSTOMIZATION.glasses,
    headphones: typeof src.headphones === "boolean" ? src.headphones : DEFAULT_BOT_CUSTOMIZATION.headphones,
    hoodie: typeof src.hoodie === "boolean" ? src.hoodie : DEFAULT_BOT_CUSTOMIZATION.hoodie,
    auraColor: typeof src.auraColor === "string" && AURA_COLORS.includes(src.auraColor) ? src.auraColor : DEFAULT_BOT_CUSTOMIZATION.auraColor,
  };
}

export function sanitizeWardrobe(raw: unknown): BotWardrobe {
  const src = isRecord(raw) ? raw : {};
  return { male: sanitizeCustomization(src.male), female: sanitizeCustomization(src.female) };
}

/* --------------------------------- progress ------------------------------- */

function sanitizeCard(raw: unknown): Card | null {
  if (!isRecord(raw)) return null;
  const { id, name, character, tier, rarity, hp, type, moves, earnedAt } = raw;
  if (typeof id !== "string" || !id || typeof name !== "string" || !name) return null;
  if (character !== "male" && character !== "female") return null;
  if (typeof tier !== "string" || !TIERS.includes(tier as Tier)) return null;
  if (typeof rarity !== "string" || !RARITIES.includes(rarity as Rarity)) return null;
  if (typeof hp !== "number" || !Number.isFinite(hp)) return null;
  if (typeof type !== "string" || !Array.isArray(moves) || !moves.every((m) => typeof m === "string")) return null;
  if (typeof earnedAt !== "number" || !Number.isFinite(earnedAt)) return null;
  const card: Card = {
    id,
    name,
    character,
    tier: tier as Tier,
    rarity: rarity as Rarity,
    hp,
    type,
    moves: moves.slice(0, 8),
    earnedAt,
  };
  if (typeof raw.catalogId === "string" && raw.catalogId) card.catalogId = raw.catalogId;
  if (typeof raw.seriesNumber === "number" && Number.isInteger(raw.seriesNumber) && raw.seriesNumber > 0) {
    card.seriesNumber = raw.seriesNumber;
  }
  if (raw.series === 1 || raw.series === 2) card.series = raw.series;
  if (typeof raw.emblem === "string" && raw.emblem) card.emblem = raw.emblem.slice(0, 12);
  if (typeof raw.tagline === "string" && raw.tagline) card.tagline = raw.tagline.slice(0, 180);
  if (typeof raw.unlockHint === "string" && raw.unlockHint) card.unlockHint = raw.unlockHint.slice(0, 140);
  if (typeof raw.eventType === "string" && raw.eventType) card.eventType = raw.eventType.slice(0, 64);
  return card;
}

export function emptyProgress(): Progress {
  return { aura: 0, streak: 0, sessions: 0, cards: [] };
}

export function sanitizeProgress(raw: unknown): Progress {
  if (!isRecord(raw)) return emptyProgress();
  const progress: Progress = {
    aura: asCount(raw.aura),
    streak: asCount(raw.streak),
    sessions: asCount(raw.sessions),
    cards: Array.isArray(raw.cards)
      ? raw.cards.map(sanitizeCard).filter((c): c is Card => c !== null).slice(0, 500)
      : [],
  };
  if (typeof raw.lastSessionDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.lastSessionDate)) {
    progress.lastSessionDate = raw.lastSessionDate;
  }
  return progress;
}

function looksLikeProgress(raw: unknown): boolean {
  return isRecord(raw) && ("aura" in raw || "streak" in raw || "sessions" in raw || "cards" in raw);
}

/* --------------------------------- momentum ------------------------------- */

function sanitizePending(raw: unknown): PendingPenalty | null {
  if (!isRecord(raw)) return null;
  if (raw.kind !== "abandon" && raw.kind !== "checkin_ignored") return null;
  if (typeof raw.at !== "number" || !Number.isFinite(raw.at)) return null;
  if (typeof raw.amount !== "number" || !Number.isFinite(raw.amount)) return null;
  if (typeof raw.id !== "number" || !Number.isFinite(raw.id)) return null;
  return { id: raw.id, kind: raw.kind, at: raw.at, amount: raw.amount };
}

function sanitizeMomentumEvent(raw: unknown): MomentumEvent | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== "number" || typeof raw.at !== "number" || typeof raw.delta !== "number") return null;
  if (typeof raw.type !== "string") return null;
  return {
    id: raw.id,
    type: raw.type as MomentumEvent["type"],
    at: raw.at,
    delta: raw.delta,
    note: typeof raw.note === "string" ? raw.note : undefined,
  };
}

export function sanitizeMomentum(raw: unknown): MomentumState {
  if (!isRecord(raw)) return createMomentum();
  const fresh = createMomentum();
  if (typeof raw.score !== "number" || !Number.isFinite(raw.score)) return fresh;
  return {
    score: Math.max(0, Math.min(100, raw.score)),
    mood: typeof raw.mood === "string" && TIERS.includes(raw.mood as Tier) ? (raw.mood as Tier) : fresh.mood,
    slumpMin: typeof raw.slumpMin === "number" && Number.isFinite(raw.slumpMin) ? raw.slumpMin : null,
    recoveryAwarded: raw.recoveryAwarded === true,
    pauses: asCount(raw.pauses),
    pending: Array.isArray(raw.pending) ? raw.pending.map(sanitizePending).filter((p): p is PendingPenalty => p !== null) : [],
    eventLog: Array.isArray(raw.eventLog)
      ? raw.eventLog.map(sanitizeMomentumEvent).filter((e): e is MomentumEvent => e !== null).slice(-50)
      : [],
    seq: asCount(raw.seq),
    lastReason: asString(raw.lastReason, "restored"),
    lastChange: typeof raw.lastChange === "number" && Number.isFinite(raw.lastChange) ? raw.lastChange : 0,
  };
}

/* -------------------------------- transcript ------------------------------ */

export function sanitizeTranscript(raw: unknown): TranscriptEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((e): e is Record<string, unknown> => isRecord(e))
    .filter(
      (e) =>
        typeof e.id === "string" &&
        typeof e.at === "number" &&
        Number.isFinite(e.at) &&
        typeof e.kind === "string" &&
        KINDS.includes(e.kind as TranscriptKind) &&
        typeof e.text === "string" &&
        e.text.trim().length > 0,
    )
    .map((e) => ({ id: e.id as string, at: e.at as number, kind: e.kind as TranscriptKind, text: (e.text as string).slice(0, 500) }))
    .slice(-CHECKIN_CONFIG.transcriptCap);
}

export function sanitizeAwarded(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of raw) {
    if (typeof v === "string" && v && !seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  }
  return out.slice(-500);
}

/* --------------------------------- loaders -------------------------------- */

function readValid<T>(
  storage: StorageLike | null,
  key: string,
  validate: (raw: unknown) => T,
): { found: boolean; data?: T } {
  if (!storage) return { found: false };
  try {
    const raw = storage.getItem(key);
    if (!raw) return { found: false };
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== STORAGE_VERSION || !("data" in parsed)) return { found: false };
    return { found: true, data: validate(parsed.data) };
  } catch {
    return { found: false };
  }
}

function loadSlice<T>(
  key: string,
  validate: (raw: unknown) => T,
  fallback: () => T,
  storage?: StorageLike | null,
): T {
  const store = storage === undefined ? defaultStorage() : storage;
  const result = readValid(store, key, validate);
  return result.found && result.data !== undefined ? result.data : fallback();
}

function saveSlice<T>(key: string, data: T, storage?: StorageLike | null): void {
  writeEnvelope(storage === undefined ? defaultStorage() : storage, key, data);
}

/** Load progress from v2; migrate legacy v1 raw JSON once; fall back safely. */
export function loadProgress(storage?: StorageLike | null): Progress {
  const store = storage === undefined ? defaultStorage() : storage;
  const current = readValid(store, STORAGE_KEYS.progress, sanitizeProgress);
  if (current.found && current.data) return current.data;
  if (store) {
    try {
      const legacyRaw = store.getItem(LEGACY_PROGRESS_KEY);
      if (legacyRaw) {
        const parsed: unknown = JSON.parse(legacyRaw);
        if (looksLikeProgress(parsed)) {
          const migrated = sanitizeProgress(parsed);
          writeEnvelope(store, STORAGE_KEYS.progress, migrated);
          return migrated;
        }
      }
    } catch {
      /* corrupted legacy data -> fresh */
    }
  }
  return emptyProgress();
}

export function saveProgress(progress: Progress, storage?: StorageLike | null): void {
  saveSlice(STORAGE_KEYS.progress, progress, storage);
}

export function loadAppSettings(storage?: StorageLike | null): AppSettings {
  return loadSlice(STORAGE_KEYS.settings, sanitizeAppSettings, () => ({ ...DEFAULT_APP_SETTINGS }), storage);
}

export function saveAppSettings(settings: AppSettings, storage?: StorageLike | null): void {
  saveSlice(STORAGE_KEYS.settings, settings, storage);
}

export function loadWardrobe(storage?: StorageLike | null): BotWardrobe {
  return loadSlice(STORAGE_KEYS.bots, sanitizeWardrobe, () => sanitizeWardrobe(null), storage);
}

export function saveWardrobe(wardrobe: BotWardrobe, storage?: StorageLike | null): void {
  saveSlice(STORAGE_KEYS.bots, wardrobe, storage);
}

export function loadMomentum(storage?: StorageLike | null): MomentumState {
  return loadSlice(STORAGE_KEYS.momentum, sanitizeMomentum, createMomentum, storage);
}

export function saveMomentum(momentum: MomentumState, storage?: StorageLike | null): void {
  saveSlice(STORAGE_KEYS.momentum, momentum, storage);
}

export function loadTranscript(storage?: StorageLike | null): TranscriptEntry[] {
  return loadSlice(STORAGE_KEYS.transcript, sanitizeTranscript, () => [], storage);
}

export function saveTranscript(entries: readonly TranscriptEntry[], storage?: StorageLike | null): void {
  saveSlice(STORAGE_KEYS.transcript, [...entries].slice(-CHECKIN_CONFIG.transcriptCap), storage);
}

export function loadAwardedEvents(storage?: StorageLike | null): string[] {
  return loadSlice(STORAGE_KEYS.awarded, sanitizeAwarded, () => [], storage);
}

export function saveAwardedEvents(ids: readonly string[], storage?: StorageLike | null): void {
  saveSlice(STORAGE_KEYS.awarded, sanitizeAwarded(ids), storage);
}

/** Reminder settings keep the v1 key/format so existing installs keep their toggles. */
export function loadReminders(storage?: StorageLike | null): ReminderSettings {
  const store = storage === undefined ? defaultStorage() : storage;
  if (!store) return { ...DEFAULT_REMINDER_SETTINGS };
  try {
    const raw = store.getItem(STORAGE_KEYS.reminders);
    return sanitizeReminderSettings(raw ? JSON.parse(raw) : null);
  } catch {
    return { ...DEFAULT_REMINDER_SETTINGS };
  }
}

export function saveReminders(settings: ReminderSettings, storage?: StorageLike | null): void {
  const store = storage === undefined ? defaultStorage() : storage;
  if (!store) return;
  try {
    store.setItem(STORAGE_KEYS.reminders, JSON.stringify(settings));
  } catch {
    /* ignore */
  }
}

export function loadReminderHistory(storage?: StorageLike | null): number[] {
  const store = storage === undefined ? defaultStorage() : storage;
  if (!store) return [];
  try {
    const raw = store.getItem(STORAGE_KEYS.reminderHistory);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((t): t is number => typeof t === "number" && Number.isFinite(t) && t > 0).slice(-50);
  } catch {
    return [];
  }
}

export function saveReminderHistory(history: readonly number[], storage?: StorageLike | null): void {
  const store = storage === undefined ? defaultStorage() : storage;
  if (!store) return;
  try {
    store.setItem(STORAGE_KEYS.reminderHistory, JSON.stringify(history.slice(-50)));
  } catch {
    /* ignore */
  }
}

/** Remove every LOCK IN key (handy for tests / reset). */
export function clearAll(storage?: StorageLike | null): void {
  const store = storage === undefined ? defaultStorage() : storage;
  if (!store) return;
  try {
    for (const key of [...Object.values(STORAGE_KEYS), LEGACY_PROGRESS_KEY]) store.removeItem(key);
  } catch {
    /* ignore */
  }
}

/* ------------------------------ aura / momentum ledger ------------------------------ */

export interface LedgerEntry {
  id: string;
  at: number;
  /** "aura" (+/- aura points) or "momentum" (+/- momentum points). */
  unit: "aura" | "momentum";
  amount: number;
  label: string;
}

const LEDGER_KEY = "lockin_ledger_v1";
const LEDGER_CAP = 60;

export function sanitizeLedger(raw: unknown): LedgerEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (e): e is LedgerEntry =>
        !!e &&
        typeof e === "object" &&
        typeof (e as LedgerEntry).id === "string" &&
        typeof (e as LedgerEntry).at === "number" &&
        ((e as LedgerEntry).unit === "aura" || (e as LedgerEntry).unit === "momentum") &&
        typeof (e as LedgerEntry).amount === "number" &&
        typeof (e as LedgerEntry).label === "string",
    )
    .slice(0, LEDGER_CAP);
}

export function loadLedger(storage: StorageLike | null = defaultStorage()): LedgerEntry[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(LEDGER_KEY);
    return raw ? sanitizeLedger(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

export function saveLedger(entries: readonly LedgerEntry[], storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(LEDGER_KEY, JSON.stringify(entries.slice(0, LEDGER_CAP)));
  } catch {
    /* storage full / blocked */
  }
}

/* ---------- app-level Focus Timer state (survives tab switches + reloads) ---------- */
const TIMER_KEY = "lockin_timer_v1";

export interface PersistedTimer {
  phase: "idle" | "running" | "paused" | "completed";
  durationMs: number;
  remainingMs: number;
  endsAt: number | null;
  pausedAt: number | null;
  pauses: number;
}

function sanitizeTimer(raw: unknown): PersistedTimer | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const phases = ["idle", "running", "paused", "completed"] as const;
  if (!phases.includes(r.phase as PersistedTimer["phase"])) return null;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const durationMs = num(r.durationMs);
  const remainingMs = num(r.remainingMs);
  if (!durationMs || durationMs <= 0 || remainingMs === null) return null;
  return {
    phase: r.phase as PersistedTimer["phase"],
    durationMs,
    remainingMs,
    endsAt: num(r.endsAt),
    pausedAt: num(r.pausedAt),
    pauses: num(r.pauses) ?? 0,
  };
}

export function loadTimer(storage: StorageLike | null = defaultStorage()): PersistedTimer | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(TIMER_KEY);
    return raw ? sanitizeTimer(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveTimer(state: PersistedTimer | null, storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    if (!state || state.phase === "idle") storage.removeItem(TIMER_KEY);
    else storage.setItem(TIMER_KEY, JSON.stringify(state));
  } catch {
    /* storage blocked */
  }
}
