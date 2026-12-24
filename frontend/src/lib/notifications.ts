/**
 * LOCK IN roast reminders — pure rules + tiny browser adapters.
 *
 * Zomato-style nudges, generated from deterministic templates (no LLM credits):
 *   bad  (Cooked Bot / Girlllll)            -> STRONG roast
 *   mid  (Performative Bot / Girlie)        -> MEDIUM callout
 *   good (Locked In Bot / Girl Boss)        -> HYPE only
 *
 * This file has no runtime imports so `node --test` can load the .ts directly.
 */

export type Tier = "good" | "mid" | "bad";
export type Character = "male" | "female";
export type Tone = "strong" | "medium" | "hype";
export type ReminderScenario = "procrastinating" | "task_delayed" | "timer_not_started" | "streak_dying";
export type NotificationSupport = "granted" | "denied" | "default" | "unsupported";

export interface ReminderSettings {
  autoEnabled: boolean;
  quietEnabled: boolean;
  quietStart: string; // HH:MM, 24-hour local time
  quietEnd: string; // HH:MM, 24-hour local time
}

export interface Reminder {
  scenario: ReminderScenario;
  tier: Tier;
  character: Character;
  stateLabel: string;
  tone: Tone;
  title: string;
  body: string;
  taskLabel: string;
}

export interface ReminderInput {
  scenario: ReminderScenario;
  tier: Tier;
  character: Character;
  task?: string | null;
  streak?: number;
}

export const REMINDER_SETTINGS_KEY = "lockin_reminders_v1";
export const REMINDER_HISTORY_KEY = "lockin_reminders_history_v1";

export const DEFAULT_SETTINGS: ReminderSettings = {
  autoEnabled: false,
  quietEnabled: true,
  quietStart: "22:00",
  quietEnd: "07:00",
};

/** Frequency cap for AUTOMATIC reminders. Manual demos never consume quota. */
export const FREQUENCY_CAP = {
  maxPerWindow: 3,
  windowMs: 60 * 60 * 1000,
  minGapMs: 10 * 60 * 1000,
} as const;

/** When the background tick fires while this tab is open. */
export const AUTO_RULES = {
  timerNotStartedMs: 2 * 60 * 1000,
  procrastinatingIdleMs: 10 * 60 * 1000,
  streakDyingHour: 20, // 8 PM local time
  checkIntervalMs: 15 * 1000,
} as const;

export const REMINDER_SCENARIOS: ReadonlyArray<{
  id: ReminderScenario;
  emoji: string;
  label: string;
  hint: string;
}> = [
  { id: "procrastinating", emoji: "🫠", label: "Procrastinating", hint: "all talk, no start" },
  { id: "task_delayed", emoji: "⏳", label: "Task delayed", hint: "pushed it. again." },
  { id: "timer_not_started", emoji: "⏱️", label: "Timer not started", hint: "25:00, untouched" },
  { id: "streak_dying", emoji: "🔥", label: "Streak dying", hint: "flame needs fuel" },
];

const MALE_STATES: Record<Tier, string> = {
  good: "Locked In Bot",
  mid: "Performative Bot",
  bad: "Cooked Bot",
};

const FEMALE_STATES: Record<Tier, string> = {
  good: "Girl Boss",
  mid: "Performative Girlie",
  bad: "Girlllll",
};

export function toneForTier(tier: Tier): Tone {
  return tier === "bad" ? "strong" : tier === "mid" ? "medium" : "hype";
}

export function stateLabelFor(tier: Tier, character: Character): string {
  return (character === "female" ? FEMALE_STATES : MALE_STATES)[tier];
}

function capFirst(text: string): string {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

/**
 * Turn a raw task sentence into a short noun phrase for the notification:
 * "Bro I need study RAG, I keep scrolling" -> "RAG notes".
 */
export function taskLabel(task?: string | null): string {
  const raw = (task ?? "").replace(/\s+/g, " ").trim();
  if (!raw) return "That task";

  let first = raw.split(/[,.;\n!?]/)[0].trim();
  first = first.replace(/^(?:bro|yaar|dude|girl)[,\s]+/i, "");
  first = first.replace(
    /^(?:i\s+(?:really\s+)?(?:need|want|have|gotta|should)\s+(?:to\s+)?|i\s+(?:gotta|should)\s+|need\s+to\s+|gotta\s+|please\s+)/i,
    "",
  );
  if (/^study\s+/i.test(first)) {
    const topic = first.replace(/^study\s+/i, "").trim();
    first = /^[\w-]+$/.test(topic) ? `${topic} notes` : topic;
  }
  if (!first) return "That task";
  return first.length > 56 ? `${first.slice(0, 55).trimEnd()}…` : first;
}

/** Build the exact title/body/tone for a scenario, state, character and task. */
export function buildReminder(input: ReminderInput): Reminder {
  const tier = input.tier;
  const character = input.character;
  const tone = toneForTier(tier);
  const stateLabel = stateLabelFor(tier, character);
  const label = taskLabel(input.task);
  const task = label === "That task" ? "that task" : label;
  const taskStart = capFirst(task);
  const streak = Math.max(0, Math.floor(input.streak ?? 0));
  const streakStart = streak > 0 ? `${streak}-day streak is` : "Your streak is";

  const bodies: Record<Tier, Record<ReminderScenario, string>> = {
    bad: {
      procrastinating: `${taskStart} still closed? You've been "about to start" all day. Open it and lock in for 25. NOW.`,
      task_delayed: `${taskStart} delayed. Again. That's not "later", that's larping. 25 minutes. Start now.`,
      timer_not_started: `Timer's still at 25:00 and ${task} isn't going to do itself. Hit START. No excuses.`,
      streak_dying: `${streakStart} on life support. One 25-min session before midnight. Don't let it flatline.`,
    },
    mid: {
      procrastinating: `Lots of planning, zero opening. ${taskStart} — still untouched. Give me one real step, not a prettier to-do list.`,
      task_delayed: `Delayed again? The aesthetic is immaculate, the progress isn't. ${taskStart}, 25 minutes. Go.`,
      timer_not_started: `Timer not started. You've got the vibe, the plan, and zero minutes logged. ${taskStart} won't finish itself — press START.`,
      streak_dying: `${streakStart} fading while you curate your next move. One 25-min session. Keep it.`,
    },
    good: {
      procrastinating: `You've got aura to spare. Next up: ${task} — 25 minutes and the streak gets even louder. Let's go!`,
      task_delayed: `Even legends take a beat. ${taskStart} can still happen today — one 25-min rep, aura included. You've got this!`,
      timer_not_started: `Timer's waiting, champ. ${taskStart}, 25 minutes, one more aura haul. You've got this!`,
      streak_dying: `${streakStart} looking legendary. One 25-min session today keeps the flame alive. Let's go!`,
    },
  };

  return {
    scenario: input.scenario,
    tier,
    character,
    stateLabel,
    tone,
    title: `${stateLabel} watching.`,
    body: bodies[tier][input.scenario],
    taskLabel: label,
  };
}

/* ------------------------------ quiet hours ------------------------------ */

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseTimeToMinutes(value: string): number | null {
  const match = TIME_RE.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Local-time quiet window. Supports overnight windows such as 22:00 → 07:00. */
export function isInQuietHours(settings: ReminderSettings, now: Date = new Date()): boolean {
  if (!settings.quietEnabled) return false;
  const start = parseTimeToMinutes(settings.quietStart);
  const end = parseTimeToMinutes(settings.quietEnd);
  if (start === null || end === null || start === end) return false;
  const current = now.getHours() * 60 + now.getMinutes();
  if (start < end) return current >= start && current < end;
  return current >= start || current < end;
}

/** If currently quiet, when does this quiet window end? Otherwise null. */
export function quietHoursEndAt(settings: ReminderSettings, now: Date = new Date()): Date | null {
  if (!isInQuietHours(settings, now)) return null;
  const end = parseTimeToMinutes(settings.quietEnd);
  if (end === null) return null;
  const result = new Date(now.getTime());
  result.setHours(Math.floor(end / 60), end % 60, 0, 0);
  if (result.getTime() <= now.getTime()) result.setDate(result.getDate() + 1);
  return result;
}

export function formatClock(date: Date): string {
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

/* ----------------------------- frequency cap ----------------------------- */

export interface CapCheck {
  allowed: boolean;
  code: "ok" | "cooldown" | "cap";
  remaining: number;
  recentCount: number;
  nextAllowedAt: number | null;
}

/** Sliding window: max 3 per rolling hour, and at least 10 min between sends. */
export function checkFrequencyCap(history: readonly number[], nowMs: number): CapCheck {
  const recent = history
    .filter((t) => Number.isFinite(t) && t <= nowMs && nowMs - t < FREQUENCY_CAP.windowMs)
    .sort((a, b) => a - b);
  const remaining = Math.max(0, FREQUENCY_CAP.maxPerWindow - recent.length);

  if (recent.length > 0) {
    const cooldownEnd = recent[recent.length - 1] + FREQUENCY_CAP.minGapMs;
    if (nowMs < cooldownEnd) {
      return {
        allowed: false,
        code: "cooldown",
        remaining,
        recentCount: recent.length,
        nextAllowedAt: cooldownEnd,
      };
    }
  }

  if (recent.length >= FREQUENCY_CAP.maxPerWindow) {
    return {
      allowed: false,
      code: "cap",
      remaining: 0,
      recentCount: recent.length,
      nextAllowedAt: recent[0] + FREQUENCY_CAP.windowMs,
    };
  }

  return { allowed: true, code: "ok", remaining, recentCount: recent.length, nextAllowedAt: null };
}

function minutesUntil(at: number, nowMs: number): number {
  return Math.max(1, Math.ceil((at - nowMs) / 60000));
}

export interface GateResult {
  allowed: boolean;
  code: "off" | "quiet" | "cooldown" | "cap" | "ok";
  message: string;
  retryAt: number | null;
  remaining: number;
  recentCount: number;
}

/** Single gate for automatic reminders: master switch -> quiet hours -> cap. */
export function autoGate(settings: ReminderSettings, history: readonly number[], nowMs: number): GateResult {
  const cap = checkFrequencyCap(history, nowMs);

  if (!settings.autoEnabled) {
    return {
      allowed: false,
      code: "off",
      message: "Auto reminders are off. Demo roasts still work below.",
      retryAt: null,
      remaining: cap.remaining,
      recentCount: cap.recentCount,
    };
  }

  const now = new Date(nowMs);
  if (isInQuietHours(settings, now)) {
    const end = quietHoursEndAt(settings, now);
    return {
      allowed: false,
      code: "quiet",
      message: `Quiet hours — auto roasts paused until ${end ? formatClock(end) : settings.quietEnd}.`,
      retryAt: end ? end.getTime() : null,
      remaining: cap.remaining,
      recentCount: cap.recentCount,
    };
  }

  if (cap.code === "cooldown" && cap.nextAllowedAt !== null) {
    return {
      allowed: false,
      code: "cooldown",
      message: `Cooldown — next auto roast in ${minutesUntil(cap.nextAllowedAt, nowMs)} min.`,
      retryAt: cap.nextAllowedAt,
      remaining: cap.remaining,
      recentCount: cap.recentCount,
    };
  }

  if (cap.code === "cap" && cap.nextAllowedAt !== null) {
    return {
      allowed: false,
      code: "cap",
      message: `Hourly cap hit (${FREQUENCY_CAP.maxPerWindow}/hour) — resets in ${minutesUntil(cap.nextAllowedAt, nowMs)} min.`,
      retryAt: cap.nextAllowedAt,
      remaining: 0,
      recentCount: cap.recentCount,
    };
  }

  return {
    allowed: true,
    code: "ok",
    message: "Auto roasts armed. We're watching.",
    retryAt: null,
    remaining: cap.remaining,
    recentCount: cap.recentCount,
  };
}

/* ------------------------------- settings -------------------------------- */

export function sanitizeSettings(raw: unknown): ReminderSettings {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const validTime = (value: unknown, fallback: string) =>
    typeof value === "string" && parseTimeToMinutes(value) !== null ? value : fallback;
  return {
    autoEnabled: typeof source.autoEnabled === "boolean" ? source.autoEnabled : DEFAULT_SETTINGS.autoEnabled,
    quietEnabled: typeof source.quietEnabled === "boolean" ? source.quietEnabled : DEFAULT_SETTINGS.quietEnabled,
    quietStart: validTime(source.quietStart, DEFAULT_SETTINGS.quietStart),
    quietEnd: validTime(source.quietEnd, DEFAULT_SETTINGS.quietEnd),
  };
}

function hasStorage(): boolean {
  return typeof localStorage !== "undefined";
}

export function loadReminderSettings(): ReminderSettings {
  if (!hasStorage()) return { ...DEFAULT_SETTINGS };
  try {
    return sanitizeSettings(JSON.parse(localStorage.getItem(REMINDER_SETTINGS_KEY) ?? "null"));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveReminderSettings(settings: ReminderSettings): void {
  if (!hasStorage()) return;
  try {
    localStorage.setItem(REMINDER_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* storage blocked/full: settings still live for this session */
  }
}

export function loadReminderHistory(): number[] {
  if (!hasStorage()) return [];
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(REMINDER_HISTORY_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((t): t is number => typeof t === "number" && Number.isFinite(t) && t > 0).slice(-50);
  } catch {
    return [];
  }
}

export function saveReminderHistory(history: readonly number[]): void {
  if (!hasStorage()) return;
  try {
    localStorage.setItem(REMINDER_HISTORY_KEY, JSON.stringify(history.slice(-50)));
  } catch {
    /* ignore */
  }
}

/* --------------------------- browser adapters ---------------------------- */

export function browserNotificationPermission(): NotificationSupport {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

/** Call this synchronously from a click handler so browsers allow the prompt. */
export async function requestBrowserNotificationPermission(): Promise<NotificationSupport> {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

/** Show a native reminder if the browser already granted permission. */
export function showBrowserReminder(reminder: Reminder): boolean {
  if (browserNotificationPermission() !== "granted") return false;
  try {
    const notification = new Notification(reminder.title, {
      body: reminder.body,
      tag: "lockin-roast",
      icon: "/notify-icon.svg",
      badge: "/notify-icon.svg",
    });
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
    return true;
  } catch {
    return false;
  }
}
