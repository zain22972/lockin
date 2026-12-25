import type { Page, Route } from "@playwright/test";

export interface RecordedCall {
  path: string;
  body: Record<string, unknown> | null;
}

export interface MockPlan {
  roast: string;
  steps: string[];
  first_step_done: string;
  task_type: string;
  bot_state: string;
  bot_tier: string;
  score: number;
  source: string;
  language: string;
}

export const MOCK_PLAN: MockPlan = {
  roast: "You're doing busy-work around the task, not the task. I see you.",
  steps: ["Put the phone in another room.", "Open the task file and read the prompt once.", "Write the ugliest first draft and send it."],
  first_step_done: "Write a 5-sentence ugly first draft for it right now — no editing allowed",
  task_type: "draft",
  bot_state: "Performative Bot",
  bot_tier: "mid",
  score: 50,
  source: "mock",
  language: "english",
};

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type",
};

/** Stub every backend route the SPA can call; returns a log of the JSON payloads sent. */
export async function mockApi(page: Page, plan: Partial<MockPlan> = {}): Promise<RecordedCall[]> {
  const calls: RecordedCall[] = [];
  const response: MockPlan = { ...MOCK_PLAN, ...plan };

  const json = (route: Route, body: unknown) =>
    route.fulfill({ status: 200, headers: CORS, contentType: "application/json", body: JSON.stringify(body) });

  await page.route("**/task", async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    calls.push({ path: "task", body: req.postDataJSON() as Record<string, unknown> });
    return json(route, response);
  });

  await page.route("**/voice-task**", async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    calls.push({ path: "voice-task", body: null });
    return json(route, {
      ...response,
      transcript: "plan my DBMS revision, kal se pakka",
      transcript_source: "saaras",
    });
  });

  await page.route("**/roast-voice**", async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    calls.push({ path: "roast-voice", body: req.postDataJSON() as Record<string, unknown> });
    return json(route, {
      audio_base64: "",
      source: "mock",
      language_code: "en-IN",
      speaker: "shubh_en_recovery",
    });
  });

  await page.route("**/doc-ai/parse**", async (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return json(route, {
      job_id: "docai_mock_e2e01",
      run_id: "run_e2e01",
      status: "pending",
      filename: "RAG_Embeddings_Notes.pdf",
      language: "en-IN",
      output_format: "md",
      content_type: "mixed",
      model: "sarvam-vision-v1",
      endpoint: "https://api.sarvam.ai/doc-ai/v1/job/parse",
      source: "mock",
      skeleton: true,
    });
  });

  await page.route("**/doc-ai/jobs/*/status**", async (route) => {
    return json(route, {
      job_id: "docai_mock_e2e01",
      status: "completed",
      pipeline: "parse",
      model: "sarvam-vision-v1",
      usage: { pages_processed: 1 },
      documents: [{ filename: "RAG_Embeddings_Notes.pdf", status: "completed" }],
      source: "mock",
      skeleton: true,
    });
  });

  await page.route("**/doc-ai/jobs/*/results**", async (route) => {
    return json(route, {
      job_id: "docai_mock_e2e01",
      status: "completed",
      type: "digitise",
      output_format: "md",
      model: "sarvam-vision-v1",
      filename: "RAG_Embeddings_Notes.pdf",
      markdown: "# RAG Embeddings Notes\n\n1. Summarize chunking tradeoffs.",
      blocks: [{ block_id: "blk-1", label: "section_header", text: "RAG Embeddings Notes" }],
      suggested_task: "Study RAG Embeddings Notes and complete the 3 key sections without scrolling",
      source: "mock",
      skeleton: true,
    });
  });

  await page.route("**/agent/status**", async (route) => {
    return json(route, {
      platform: "Sarvam Voice Agents (Samvaad)",
      configured: false,
      mode: "mock_skeleton",
      missing_env: ["SARVAM_VOICE_AGENT_API_KEY", "SARVAM_ORG_ID", "SARVAM_WORKSPACE_ID", "SARVAM_AGENT_APP_ID"],
      auth_header: "X-API-Key",
      python_sdk: "sarvam-conv-ai-sdk",
      web_sdk: "@sarvam/voice-agents-sdk/browser",
      embed_widget: "@sarvam/voice-agents-embed",
      models: { stt: "saaras:v4", llm: "sarvam-105b-conversations", tts: "bulbul:v4-flash" },
      service_urls: { authoring: "https://apps.sarvam.ai/api/app-authoring" },
      skeleton: true,
    });
  });

  await page.route("**/agent/blueprint**", async (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return json(route, {
      agent_name: "LOCK IN — Performative Bot",
      platform: "Sarvam Voice Agents (Samvaad)",
      persona: "sharp_funny",
      character: "male",
      language: "hyderabadi",
      language_code: "hi-IN",
      initial_language_name: "Hindi",
      roast_tier: "clean",
      speaker: "sunny_enhi_customer",
      greeting: "Hau bhai, LOCK IN check-in call hai.",
      system_prompt: "Push them to start step 1.",
      tools: [],
      models: { stt: "saaras:v4", llm: "sarvam-105b-conversations", tts: "bulbul:v4-flash" },
      python_sdk_snippet: "from sarvam_conv_ai_sdk import AsyncSamvaadAgent",
      skeleton: true,
    });
  });

  await page.route("**/agent/session**", async (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return json(route, {
      session_id: "samvaad_skel_e2e01",
      status: "mock_active",
      configured: false,
      missing_env: ["SARVAM_VOICE_AGENT_API_KEY"],
      sdk_package: "sarvam-conv-ai-sdk",
      interaction_config: { interaction_type: "CALL", sample_rate: 16000 },
      preview_transcript: [
        { role: "agent", text: "Hau bhai, LOCK IN check-in call hai." },
        { role: "user", text: "Opening RAG notes now." },
      ],
      source: "mock",
      skeleton: true,
    });
  });

  return calls;
}
