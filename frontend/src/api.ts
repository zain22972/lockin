import type {
  AgentBlueprintResponse,
  AgentPlanResponse,
  AgentSessionResponse,
  AgentStatusResponse,
  Character,
  CoopRoomResponse,
  DictateCleanResponse,
  DocAiContentType,
  DocAiOutputFormat,
  DocAiParseResponse,
  DocAiResultsResponse,
  DocAiStatusResponse,
  Language,
  MayuraTranslateBatchResponse,
  MayuraTranslateResponse,
  PrismJudgeResponse,
  RoastTier,
  RoastVoiceResponse,
  TaskRequest,
  TaskResponse,
  Tier,
  VisitStats,
} from "./types";

const API = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const TIMEOUT_MS = 60000;
const BYOK_STORAGE_KEY = "lockin_sarvam_api_key";

/** Read optional per-session BYOK Sarvam API key (stored only in sessionStorage). */
export function getSessionSarvamKey(): string {
  try {
    return (window.sessionStorage.getItem(BYOK_STORAGE_KEY) || "").trim();
  } catch {
    return "";
  }
}

/** Save or clear optional per-session BYOK Sarvam API key. */
export function setSessionSarvamKey(key: string): void {
  try {
    const clean = key.trim();
    if (clean) window.sessionStorage.setItem(BYOK_STORAGE_KEY, clean);
    else window.sessionStorage.removeItem(BYOK_STORAGE_KEY);
  } catch {
    /* ignore storage failures */
  }
}

function authHeaders(existing?: HeadersInit): Headers {
  const h = new Headers(existing);
  const byok = getSessionSarvamKey();
  if (byok) h.set("X-Sarvam-Api-Key", byok);
  return h;
}

export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

const STATUS_FRIENDLY: Record<number, string> = {
  400: "That request didn't look right — tweak it and try again.",
  401: "Sarvam rejected the API key. Double-check it in Customize → Sarvam API Key.",
  403: "Your Sarvam key can't access this feature. Try another key or use demo mode.",
  404: "That item no longer exists on the server (it may have restarted).",
  409: "Someone already got there first — refresh and try again.",
  422: "Some of that input wasn't valid. Please adjust and retry.",
  429: "Too many requests — wait a few seconds and try again.",
  500: "LOCK IN's server hiccuped. Try again in a moment.",
  502: "LOCK IN's server is waking up. Try again in a few seconds.",
  503: "LOCK IN's server is busy right now. Try again shortly.",
  504: "LOCK IN's server took too long. Try again.",
};

/** Turn any API/network error body into a short human sentence — never raw JSON. */
export function friendlyErrorText(body: string, status: number): string {
  let detail = "";
  try {
    const parsed = JSON.parse(body) as { detail?: unknown };
    if (typeof parsed?.detail === "string") detail = parsed.detail;
    else if (Array.isArray(parsed?.detail) && parsed.detail.length > 0) {
      const first = parsed.detail[0] as { msg?: string };
      detail = first?.msg ? `Invalid ${String((first as { loc?: unknown[] }).loc?.slice(-1)?.[0] ?? "field")}: ${first.msg}` : "";
    }
  } catch {
    /* body wasn't JSON (HTML 502 page, plain text) */
  }
  detail = detail.replace(/<[^>]+>/g, "").trim();
  if (detail && !/[{}[\]]/.test(detail) && detail.length <= 140) {
    return detail.charAt(0).toUpperCase() + detail.slice(1) + (/[.!?]$/.test(detail) ? "" : ".");
  }
  return STATUS_FRIENDLY[status] ?? `Something went wrong (error ${status}). Please try again.`;
}

export async function getStatus(): Promise<{ mode: string; label: string; byok: boolean; server_live: boolean }> {
  return request("/status", { method: "GET" });
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${API}${path}`, { ...init, headers: authHeaders(init.headers), signal: ctrl.signal });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new ApiError(friendlyErrorText(text, res.status), res.status);
    }
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError("LOCK IN's server didn't answer in time. Check your connection and try again.", 0);
    }
    if (err instanceof TypeError) {
      throw new ApiError("Can't reach the LOCK IN server right now. Check your connection and retry.", 0);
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

/* ----------------- Sarvam Labs skeletons (Document AI + Samvaad) ----------------- */

export function submitDocAiParse(opts: {
  file?: File | null;
  sampleName?: string;
  pastedText?: string;
  language: string;
  outputFormat: DocAiOutputFormat;
  contentType: DocAiContentType;
  /** Page budget sent to Sarvam Vision (server clamps 1–50, default 10). */
  maxPages?: number;
}): Promise<DocAiParseResponse> {
  const form = new FormData();
  if (opts.file) {
    form.append("file", opts.file, opts.file.name);
  } else {
    form.append("sample_name", opts.sampleName || "RAG_Embeddings_Notes.pdf");
  }
  if (opts.pastedText && opts.pastedText.trim()) {
    form.append("pasted_text", opts.pastedText.trim());
  }
  form.append("language", opts.language);
  form.append("output_format", opts.outputFormat);
  form.append("content_type", opts.contentType);
  if (opts.maxPages) form.append("max_pages", String(opts.maxPages));
  return request<DocAiParseResponse>("/doc-ai/parse", { method: "POST", body: form });
}

export function getDocAiStatus(jobId: string): Promise<DocAiStatusResponse> {
  return request<DocAiStatusResponse>(`/doc-ai/jobs/${encodeURIComponent(jobId)}/status`, { method: "GET" });
}

export function getDocAiResults(
  jobId: string,
  format: DocAiOutputFormat = "md",
): Promise<DocAiResultsResponse> {
  return request<DocAiResultsResponse>(
    `/doc-ai/jobs/${encodeURIComponent(jobId)}/results?format=${encodeURIComponent(format)}`,
    { method: "GET" },
  );
}

export function getAgentStatus(): Promise<AgentStatusResponse> {
  return request<AgentStatusResponse>("/agent/status", { method: "GET" });
}

export function buildAgentBlueprint(payload: {
  character: Character;
  language: Language;
  roast_tier: RoastTier;
  task: string;
  bot_state: string;
}): Promise<AgentBlueprintResponse> {
  return request<AgentBlueprintResponse>("/agent/blueprint", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function createAgentSession(payload: {
  user_id?: string;
  character: Character;
  language: Language;
  roast_tier: RoastTier;
  task: string;
  bot_state: string;
}): Promise<AgentSessionResponse> {
  return request<AgentSessionResponse>("/agent/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function buildAgentPlan(payload: {
  utterance: string;
  character: Character;
  language: Language;
  roast_tier: RoastTier;
  bot_state: string;
}): Promise<AgentPlanResponse> {
  return request<AgentPlanResponse>("/agent/plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export interface AgentPlanStreamHandlers {
  onStatus?: (stage: string, message: string) => void;
  onMeta?: (meta: Partial<AgentPlanResponse>) => void;
  onPrep?: (item: string) => void;
  onStep?: (step: string) => void;
}

/**
 * Stream an agentic plan over SSE (`POST /agent/plan/stream`), progressively firing
 * callbacks for status, meta, prep items, and steps. Falls back cleanly to `buildAgentPlan`
 * when a mock or proxy responds with plain JSON instead of `text/event-stream`.
 */
export async function streamAgentPlan(
  payload: {
    utterance: string;
    character: Character;
    language: Language;
    roast_tier: RoastTier;
    bot_state: string;
  },
  handlers: AgentPlanStreamHandlers = {},
): Promise<AgentPlanResponse> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${API}/agent/plan/stream`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json", Accept: "text/event-stream" }),
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    });
    if (!res.ok) {
      return await buildAgentPlan(payload);
    }
    const ctype = res.headers.get("content-type") || "";
    if (!ctype.includes("text/event-stream") || !res.body) {
      return (await res.json()) as AgentPlanResponse;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let finalPlan: AgentPlanResponse | null = null;

    const handleFrame = (rawFrame: string) => {
      let eventName = "message";
      const dataLines: string[] = [];
      for (const line of rawFrame.split("\n")) {
        if (line.startsWith("event:")) eventName = line.slice(6).trim();
        else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
      }
      if (!dataLines.length) return;
      try {
        const parsed = JSON.parse(dataLines.join("\n")) as Record<string, unknown>;
        if (eventName === "status") {
          handlers.onStatus?.(String(parsed.stage ?? ""), String(parsed.message ?? ""));
        } else if (eventName === "meta") {
          handlers.onMeta?.(parsed as Partial<AgentPlanResponse>);
        } else if (eventName === "prep" && typeof parsed.item === "string") {
          handlers.onPrep?.(parsed.item);
        } else if (eventName === "step" && typeof parsed.step === "string") {
          handlers.onStep?.(parsed.step);
        } else if (eventName === "plan") {
          finalPlan = parsed as unknown as AgentPlanResponse;
        }
      } catch {
        /* skip malformed SSE frame */
      }
    };

    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const frames = buffer.split("\n\n");
      buffer = frames.pop() ?? "";
      for (const f of frames) {
        if (f.trim()) handleFrame(f);
      }
    }
    if (buffer.trim()) handleFrame(buffer);
    if (finalPlan) return finalPlan;
    return await buildAgentPlan(payload);
  } catch {
    return await buildAgentPlan(payload);
  } finally {
    clearTimeout(timer);
  }
}

/* ----------------- Co-op Lock In Squad Rooms ----------------- */

export function createCoopRoom(payload: {
  host_name: string;
  character: Character;
  tier: Tier;
  score: number;
  task: string;
  steps_done: number;
  steps_total: number;
  timer_phase: "idle" | "running" | "paused" | "completed";
}): Promise<CoopRoomResponse> {
  return request<CoopRoomResponse>("/coop/rooms", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function getCoopRoom(code: string): Promise<CoopRoomResponse> {
  return request<CoopRoomResponse>(`/coop/rooms/${encodeURIComponent(code)}`, { method: "GET" });
}

export function joinCoopRoom(
  code: string,
  payload: {
    name: string;
    character: Character;
    tier: Tier;
    score: number;
    task: string;
    steps_done: number;
    steps_total: number;
    timer_phase: "idle" | "running" | "paused" | "completed";
  },
): Promise<CoopRoomResponse> {
  return request<CoopRoomResponse>(`/coop/rooms/${encodeURIComponent(code)}/join`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function syncCoopMember(
  code: string,
  payload: {
    member_id: string;
    character?: Character;
    tier?: Tier;
    score?: number;
    task?: string;
    steps_done?: number;
    steps_total?: number;
    timer_phase?: "idle" | "running" | "paused" | "completed";
  },
): Promise<CoopRoomResponse> {
  return request<CoopRoomResponse>(`/coop/rooms/${encodeURIComponent(code)}/sync`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function sendCoopNudge(
  code: string,
  payload: { member_id: string; message: string; kind?: string },
): Promise<CoopRoomResponse> {
  return request<CoopRoomResponse>(`/coop/rooms/${encodeURIComponent(code)}/nudge`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function addCoopDemoBuddy(code: string): Promise<CoopRoomResponse> {
  return request<CoopRoomResponse>(`/coop/rooms/${encodeURIComponent(code)}/demo-buddy`, {
    method: "POST",
  });
}

/* ----------------- Sarvam Prism, Mayura Translate & Sarvam Dictate ----------------- */

export function judgeWithPrism(payload: {
  task: string;
  steps?: string[];
  user_text: string;
  language: Language;
  mode?: "teach_back" | "excuse";
}): Promise<PrismJudgeResponse> {
  return request<PrismJudgeResponse>("/prism/judge", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function translateWithMayura(payload: {
  text: string;
  target_language: Language;
  source_language?: string;
  mode?: "formal" | "modern-colloquial" | "classic-colloquial" | "code-mixed";
}): Promise<MayuraTranslateResponse> {
  return request<MayuraTranslateResponse>("/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function translateBatchWithMayura(payload: {
  texts: string[];
  target_language: Language;
  source_language?: string;
  mode?: "formal" | "modern-colloquial" | "classic-colloquial" | "code-mixed";
}): Promise<MayuraTranslateBatchResponse> {
  return request<MayuraTranslateBatchResponse>("/translate/batch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function cleanWithDictate(opts: {
  file?: File | Blob | null;
  filename?: string;
  rawText?: string;
  language: Language;
  styleRules?: string;
}): Promise<DictateCleanResponse> {
  const form = new FormData();
  if (opts.file) {
    form.append("file", opts.file, opts.filename || "brain-dump.webm");
  }
  if (opts.rawText) {
    form.append("raw_text", opts.rawText);
  }
  form.append("language", opts.language);
  if (opts.styleRules) {
    form.append("style_rules", opts.styleRules);
  }
  return request<DictateCleanResponse>("/dictate/clean", {
    method: "POST",
    body: form,
  });
}

/** Record one page view for the visitor counter (fire-and-forget). */
export function recordVisit(visitorId: string): Promise<VisitStats> {
  return request<VisitStats>("/visits", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ visitor_id: visitorId }),
  });
}

export function getVisitStats(): Promise<VisitStats> {
  return request<VisitStats>("/visits", { method: "GET" });
}

export type { Character };
