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

  // Honest backend mode probe used by the top-bar ModeBadge (demo mode in tests).
  await page.route("**/visits", async (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return json(route, {
      total_views: 1234,
      unique_visitors: 321,
      today_views: 42,
      last_7_days: [{ date: "2026-12-26", views: 42 }],
    });
  });

  await page.route("**/status", async (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return json(route, { mode: "mock", label: "Demo mode · mock data", byok: false, server_live: false });
  });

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
    const fd = route.request().postDataBuffer()?.toString("latin1") ?? "";
    const maxPages = Number(/name="max_pages"\r?\n\r?\n(\d+)/.exec(fd)?.[1] ?? "10");
    calls.push({ path: "doc-ai/parse", body: { max_pages: maxPages } });
    return json(route, {
      pages_total: 1,
      pages_sent: 0,
      truncated: false,
      text_kept_chars: 120,
      text_dropped_chars: 40,
      est_tokens: 30,
      cached: false,
      usage: { pages_total: 1, pages_sent: 0, est_tokens: 30, credits_spent: 0 },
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

  await page.route("**/agent/plan**", async (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const body = (route.request().postDataJSON() ?? {}) as { utterance?: string };
    const utterance = body.utterance ?? "Make a 35 min Hyderabadi chicken biryani cooking plan";
    return json(route, {
      plan_id: "plan_e2e01",
      utterance,
      title: "Hyderabadi Chicken Biryani — 35 Min Plan",
      category: "cooking",
      agent_reply: "Locked in! Your 35-minute cooking plan is ready — hit Start and let's cook.",
      prep_label: "Ingredients & Kitchen Prep",
      prep_items: [
        "Basmati rice (1.5 cups, soaked) + chicken (350g)",
        "2 sliced onions, ginger-garlic paste, curd, mint & coriander",
        "Whole spices, biryani masala, ghee & heavy pot",
      ],
      steps: [
        "Prep & parboil (9m): soak rice, chop onions/herbs, and marinate chicken.",
        "Sear & layer (19m): brown onions, cook chicken 70%, layer rice + mint.",
        "Dum & plate (7m): seal lid on low flame, rest 5 min, fluff and serve.",
      ],
      first_step_done: "Clear the counter, lay out all ingredients and pans, and put water/oil on heat right now",
      recommended_timer_minutes: 35,
      agent_actions: [
        { tool: "load_checklist", label: "Load 3 timed steps + 3 prep items", args: { steps_count: 3 } },
        { tool: "set_timer", label: "Set Focus Timer to 35 min", args: { minutes: 35 } },
        { tool: "start_session", label: "Start Lock In timer immediately", args: { auto_start_timer: true } },
      ],
      language: "english",
      source: "mock",
    });
  });

  const coopMembers = [
    {
      id: "mem_host1",
      name: "Zain",
      is_host: true,
      is_demo: false,
      character: "male",
      tier: "mid",
      score: 60,
      task: "Getting ready to lock in",
      steps_done: 0,
      steps_total: 3,
      timer_phase: "idle",
      updated_at: new Date().toISOString(),
    },
  ];
  const coopNudges = [
    { id: "n1", sender: "LOCK IN", text: "Zain opened squad room LOCK-E2E1.", kind: "system", at: new Date().toISOString() },
  ];
  const coopRoomSnapshot = () => ({
    code: "LOCK-E2E1",
    member_id: "mem_host1",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    members: coopMembers,
    member_count: coopMembers.length,
    squad_aura: coopMembers.length * 40 + 60,
    nudges: coopNudges,
  });

  await page.route("**/coop/rooms**", async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const url = req.url();
    if (url.endsWith("/demo-buddy")) {
      if (coopMembers.length < 2) {
        coopMembers.push({
          id: "mem_demo1",
          name: "Aisha (Squad)",
          is_host: false,
          is_demo: true,
          character: "female",
          tier: "good",
          score: 82,
          task: "DBMS Normalization Unit 3",
          steps_done: 2,
          steps_total: 3,
          timer_phase: "running",
          updated_at: new Date().toISOString(),
        });
      }
      return json(route, coopRoomSnapshot());
    }
    if (url.endsWith("/nudge")) {
      const payload = (req.postDataJSON() ?? {}) as { message?: string };
      coopNudges.push({
        id: `n${coopNudges.length + 1}`,
        sender: "Zain",
        text: payload.message ?? "Lock in!",
        kind: "hype",
        at: new Date().toISOString(),
      });
      return json(route, coopRoomSnapshot());
    }
    return json(route, coopRoomSnapshot());
  });

  await page.route("**/prism/judge**", async (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const body = (route.request().postDataJSON() ?? {}) as {
      task?: string;
      steps?: string[];
      user_text?: string;
      language?: string;
    };
    const txt = (body.user_text ?? "").trim();
    const words = txt.split(/\s+/).filter(Boolean).length;
    const isExcuse = /later|tomorrow|tired|reels/i.test(txt);
    const refTokens = new Set(
      `${body.task ?? ""} ${(body.steps ?? []).join(" ")}`
        .toLowerCase()
        .match(/[a-z]{4,}/g) ?? [],
    );
    const userTokens = txt.toLowerCase().match(/[a-z]{4,}/g) ?? [];
    const hasOverlap = refTokens.size === 0 || userTokens.some((t) => refTokens.has(t));
    const passed = words >= 8 && hasOverlap && !isExcuse;
    return json(route, {
      model: "sarvam-prism",
      endpoint: "https://api.sarvam.ai/v2/systemone",
      language: body.language ?? "english",
      mode: "teach_back",
      pass_teach_back: passed,
      mastery_prob: passed ? 0.89 : 0.25,
      mastery_pct: passed ? 89 : 25,
      excuse_prob: isExcuse ? 0.84 : 0.08,
      excuse_detected: isExcuse,
      card_boost: passed ? "epic_boost" : "standard",
      boost_probabilities: passed
        ? { standard: 0.08, rare_boost: 0.24, epic_boost: 0.68 }
        : { standard: 0.8, rare_boost: 0.15, epic_boost: 0.05 },
      reason: passed
        ? "Feynman-level clarity (89% mastery)! Sarvam Prism armed an Epic Card-Rarity Boost."
        : "Connect it to the task — explain the actual concept in 2+ real sentences.",
      source: "mock",
    });
  });

  await page.route("**/translate/batch**", async (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const body = (route.request().postDataJSON() ?? {}) as { texts?: string[]; target_language?: string };
    calls.push({ path: "translate/batch", body: body as Record<string, unknown> });
    const lang = body.target_language ?? "kannada";
    return json(route, {
      translations: (body.texts ?? []).map((t) => `[Mayura ${lang}] ${t}`),
      target_language: lang,
      target_language_code: lang === "kannada" ? "kn-IN" : "en-IN",
      model: "mayura:v1",
      endpoint: "https://api.sarvam.ai/translate",
      source: "mock",
    });
  });

  await page.route("**/translate", async (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const body = (route.request().postDataJSON() ?? {}) as { text?: string; target_language?: string };
    const lang = body.target_language ?? "kannada";
    return json(route, {
      translated_text: `[Mayura ${lang}] ${body.text ?? ""}`,
      source_language_code: "auto",
      target_language_code: lang === "kannada" ? "kn-IN" : "en-IN",
      target_language: lang,
      model: "mayura:v1",
      endpoint: "https://api.sarvam.ai/translate",
      source: "mock",
    });
  });

  await page.route("**/dictate/clean**", async (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return json(route, {
      model: "dictate-v1",
      endpoint: "https://api.sarvam.ai/v2/dictate",
      language: "english",
      language_code: "en-IN",
      transcript: "Um revise BCNF and practice 5 SQL join queries",
      clean_markdown: "## Cleaned Brain-Dump Notes\n\n- Revise BCNF normalization.\n- Practice 5 SQL join queries.",
      checklist_steps: ["Revise BCNF normalization", "Practice 5 SQL join queries"],
      suggested_task: "Revise BCNF normalization",
      corrections: [{ heard: "Um", wrote: "(removed filler)", source: "style_rules" }],
      degraded: null,
      source: "mock",
    });
  });

  return calls;
}
