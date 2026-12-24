import type { Character, Language, RoastVoiceResponse, TaskRequest, TaskResponse } from "./types";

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
  return request<TaskResponse>(`/voice-task?${q.toString()}`, { method: "POST", body: form });
}

/** Bulbul locale is derived server-side from `language` (Hyderabadi/Hinglish/Hindi hi-IN, English en-IN). */
export function roastVoice(text: string, language: Language = "hyderabadi"): Promise<RoastVoiceResponse> {
  return request<RoastVoiceResponse>("/roast-voice", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, language }),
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
