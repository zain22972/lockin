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
  "access-control-allow-methods": "POST, OPTIONS",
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

  return calls;
}
