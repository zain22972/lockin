export const CHALLENGE_TTL_DAYS = 7;
export const CHALLENGE_TTL_MS = CHALLENGE_TTL_DAYS * 24 * 60 * 60 * 1000;
export const CHALLENGE_EXPIRED_MESSAGE = "This challenge expired. Start your own.";

export interface UrlChallenge {
  kind: "valid" | "expired";
  code: string | null;
  from: string;
  score: number | null;
  /** Unix epoch milliseconds. Null for legacy task links that carried no expiry. */
  expiresAt: number | null;
  /** Legacy links (before the URL-only challenge format) carried a task string. */
  legacyTask: string | null;
  reason?: "expired" | "broken";
}

export type ChallengeParse = { kind: "none" } | UrlChallenge;

export interface ActiveChallenge {
  code: string | null;
  from: string;
  score: number | null;
  expiresAt: number | null;
  legacyTask: string | null;
}

const CODE_RE = /^LOCK-[A-Z0-9]{4}$/;
const MAX_FROM = 32;

function cleanFrom(value: string | null): string {
  const clean = (value || "A friend").replace(/\s+/g, " ").trim().slice(0, MAX_FROM);
  return clean || "A friend";
}

/** Parse `?challenge=...` without leaking or trusting arbitrary URL content. */
export function parseUrlChallenge(search: string, now: number = Date.now()): ChallengeParse {
  const q = new URLSearchParams(search);
  if (!q.has("challenge")) return { kind: "none" };
  const raw = (q.get("challenge") || "").trim();
  const from = cleanFrom(q.get("from"));

  // New URL-only challenge: no task text, just code + score + expiry.
  if (raw === "v1") {
    const code = (q.get("code") || "").trim().toUpperCase();
    const scoreRaw = q.get("score");
    const expRaw = q.get("exp");
    const score = scoreRaw !== null && /^\d{1,3}$/.test(scoreRaw) ? Number(scoreRaw) : NaN;
    const exp = expRaw !== null && /^\d{9,13}$/.test(expRaw) ? Number(expRaw) : NaN;
    if (!CODE_RE.test(code) || !Number.isFinite(score) || score < 0 || score > 100 || !Number.isFinite(exp)) {
      return { kind: "expired", code: null, from, score: null, expiresAt: null, legacyTask: null, reason: "broken" };
    }
    // Accept seconds (canonical) and milliseconds defensively.
    const expiresAt = exp < 1e12 ? exp * 1000 : exp;
    if (expiresAt <= now) {
      return { kind: "expired", code, from, score, expiresAt, legacyTask: null, reason: "expired" };
    }
    return { kind: "valid", code, from, score, expiresAt, legacyTask: null };
  }

  // Empty, unknown-version or malformed links.
  if (!raw || /^v\d+$/i.test(raw)) {
    return { kind: "expired", code: null, from, score: null, expiresAt: null, legacyTask: null, reason: "broken" };
  }

  // Legacy task-bearing links (kept working for links shared before this change).
  const legacyTask = raw.slice(0, 160);
  return { kind: "valid", code: null, from, score: null, expiresAt: null, legacyTask };
}

export function newChallengeCode(random: () => number = Math.random): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 4; i += 1) {
    out += alphabet[Math.floor(random() * alphabet.length) % alphabet.length];
  }
  return `LOCK-${out}`;
}

export function buildChallengeUrl(
  origin: string,
  data: { code: string; from: string; score: number; expiresAt: number },
): string {
  const u = new URL("/", origin);
  u.searchParams.set("challenge", "v1");
  u.searchParams.set("code", data.code);
  u.searchParams.set("from", data.from.replace(/\s+/g, " ").trim().slice(0, MAX_FROM) || "A friend");
  u.searchParams.set("score", String(Math.max(0, Math.min(100, Math.round(data.score)))));
  u.searchParams.set("exp", String(Math.floor(data.expiresAt / 1000)));
  return u.toString();
}

export function challengeRemainingLabel(expiresAt: number | null, now: number = Date.now()): string {
  if (expiresAt === null) return "";
  const ms = expiresAt - now;
  if (ms <= 0) return "Expired";
  const days = Math.floor(ms / 86_400_000);
  if (days >= 1) return `${days} day${days === 1 ? "" : "s"} left`;
  const hours = Math.max(1, Math.ceil(ms / 3_600_000));
  return `${hours} hour${hours === 1 ? "" : "s"} left`;
}

/** True when a valid challenge target exists and has not expired. */
export function activeChallengeIsLive(c: ActiveChallenge | null, now: number = Date.now()): boolean {
  return Boolean(c && (c.expiresAt === null || c.expiresAt > now));
}

export function challengeOutcome(score: number, target: number | null): "won" | "lost" | "none" {
  if (target === null) return "none";
  return score >= target ? "won" : "lost";
}
