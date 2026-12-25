import type { Character, Language, RoastTier, RoastVoiceResponse, TaskRequest, TaskResponse } from "./types";

const API = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const TIMEOUT_MS = 60000;

async function request<T>(path: string, init: RequestInit): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${API}${path}`, { ...init, signal: ctrl.signal });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`API ${res.status}: ${text.slice(0, 140) || res.statusText}`);
    }
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      // eslint-disable-next-line preserve-caught-error -- Error.cause needs ES2022 lib; tsconfig targets ES2020.
      throw new Error("Request timed out — is the backend running at " + API + "?");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export function submitTask(payload: TaskRequest): Promise<TaskResponse> {
  return request<TaskResponse>("/task", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function submitVoice(blob: Blob, params: Omit<TaskRequest, "task">): Promise<TaskResponse> {
  const form = new FormData();
  form.append("file", blob, "voice.webm");
  const q = new URLSearchParams({
    roast_intensity: String(params.roast_intensity),
    swear_filter: String(params.swear_filter),
    character: params.character,
    tasks_done: String(params.tasks_done),
    tasks_delayed: String(params.tasks_delayed),
    streak: String(params.streak),
    language: params.language,
  });
  if (params.roast_tier) q.set("roast_tier", params.roast_tier);
  if (params.persona) q.set("persona", params.persona);
  return request<TaskResponse>(`/voice-task?${q.toString()}`, { method: "POST", body: form });
}

export interface RoastVoiceOptions {
  character?: Character;
  persona?: string;
  roastTier?: RoastTier;
  speaker?: string;
}

/**
 * Bulbul locale is derived server-side from `language` (Hyderabadi/Hinglish/Hindi hi-IN, English en-IN).
 * Part 5 adds the documented Bulbul speaker for the bot's gender + language and the persona/tier.
 */
export function roastVoice(
  text: string,
  language: Language = "hyderabadi",
  opts: RoastVoiceOptions = {},
): Promise<RoastVoiceResponse> {
  const body: Record<string, string> = { text, language };
  if (opts.character) body.character = opts.character;
  if (opts.persona) body.persona = opts.persona;
  if (opts.roastTier) body.roast_tier = opts.roastTier;
  if (opts.speaker) body.speaker = opts.speaker;
  return request<RoastVoiceResponse>("/roast-voice", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function playBase64Wav(audioBase64: string): Promise<void> {
  const audio = new Audio(`data:audio/wav;base64,${audioBase64}`);
  await audio.play();
}

export function voiceBlobSupported(): boolean {
  return typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}

export type { Character };
