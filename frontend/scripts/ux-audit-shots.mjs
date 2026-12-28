/**
 * Before/after UX audit screenshots.
 * Usage: LABEL=before node scripts/ux-audit-shots.mjs
 *        LABEL=after  node scripts/ux-audit-shots.mjs
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const LABEL = process.env.LABEL || "before";
const OUT = resolve(HERE, "../../docs/screenshots/ux-refresh", LABEL);
mkdirSync(OUT, { recursive: true });
const BASE = process.env.SHOT_BASE || "http://localhost:5173/";

const VIEWPORTS = [
  { name: "390x844", width: 390, height: 844 },
  { name: "1440x900", width: 1440, height: 900 },
];
const TABS =
  process.env.TABS ||
  (LABEL === "before"
    ? ["home", "lockin", "squad", "cards", "labs", "roasts", "stats"]
    : ["home", "cards", "squad", "more", "more-labs", "more-roasts", "more-stats"]);

const TASK = {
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
const VISITS = {
  total_views: 1234,
  unique_visitors: 567,
  today_views: 12,
  last_7_days: ["2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28"].map(
    (date, i) => ({ date, views: 10 + i * 3 }),
  ),
};

async function mockApi(page) {
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type",
  };
  await page.route("**/status", (r) =>
    r.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify({ status: "ok", mode: "mock", llm_provider: "mock" }) }),
  );
  await page.route("**/task", (r) =>
    r.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify(TASK) }),
  );
  await page.route("**/visits**", (r) =>
    r.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify(VISITS) }),
  );
  await page.route("**/agent/status**", (r) =>
    r.fulfill({
      status: 200,
      headers: cors,
      contentType: "application/json",
      body: JSON.stringify({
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
      }),
    }),
  );
  await page.route("**/coop/**", (r) =>
    r.fulfill({ status: 404, headers: cors, contentType: "application/json", body: JSON.stringify({ detail: "Not found" }) }),
  );
  await page.route("**/coop/rooms", (r) =>
    r.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify({ rooms: [] }) }),
  );
}

const browser = await chromium.launch();
const report = [];
for (const vp of VIEWPORTS) {
  for (const tab of TABS) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 });
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem("lockin_onboarding_v1", "1");
        localStorage.setItem("lockin_onboarding_status", "done");
      } catch {}
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    await mockApi(page);
    const params = new URLSearchParams({ seed: "1", language: "english", tab: tab.startsWith("more-") ? "more" : tab });
    if (tab.startsWith("more-")) params.set("section", tab.slice(5));
    await page.goto(`${BASE}?${params}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    await page.screenshot({ path: join(OUT, `${vp.name}-${tab}.png`), animations: "disabled" });
    const metrics = await page.evaluate(() => {
      const smallTargets = [...document.querySelectorAll("button, a, input")].filter((el) => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && (r.width < 44 || r.height < 44);
      }).length;
      return {
        overflow: document.documentElement.scrollWidth > window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        smallTargets,
      };
    });
    report.push({ vp: vp.name, tab, ...metrics, errors });
    await ctx.close();
  }
}
await browser.close();
console.log(JSON.stringify(report, null, 2));
