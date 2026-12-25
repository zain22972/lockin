/**
 * Regenerates the Part 5 screenshots in docs/screenshots/.
 *
 * Usage: start the app (`npm run dev` or `npm run preview`), then:
 *   node scripts/screenshots.mjs
 * Point at another URL with SHOT_BASE=http://127.0.0.1:4173/.
 * The FastAPI backend is mocked with page.route, so no API key is needed.
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(HERE, "../../docs/screenshots");
mkdirSync(OUT, { recursive: true });

const BASE = process.env.SHOT_BASE || "http://localhost:5173/";
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type",
};

const MOCK_TASK = {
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

async function mockApi(page) {
  await page.route("**/task", (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return route.fulfill({ status: 200, headers: CORS, contentType: "application/json", body: JSON.stringify(MOCK_TASK) });
  });
  await page.route("**/voice-task**", (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return route.fulfill({
      status: 200,
      headers: CORS,
      contentType: "application/json",
      body: JSON.stringify({ ...MOCK_TASK, transcript: "plan my DBMS revision, kal se pakka", transcript_source: "mock" }),
    });
  });
  await page.route("**/roast-voice**", (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    return route.fulfill({
      status: 200,
      headers: CORS,
      contentType: "application/json",
      body: JSON.stringify({ audio_base64: "", source: "mock", language_code: "en-IN", speaker: "shubh_en_recovery" }),
    });
  });
}

const MOBILE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };
const errors = [];
const browser = await chromium.launch();

async function shot(name, { viewport, url = "", prepare } = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${name}: pageerror ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`${name}: console ${m.text()}`);
  });
  await mockApi(page);
  await page.goto(BASE + url, { waitUntil: "networkidle" });
  if (prepare) await prepare(page);
  await page.waitForTimeout(350);
  await page.screenshot({ path: join(OUT, `${name}.png`), animations: "disabled" });
  const info = await page.evaluate(() => ({
    docW: document.documentElement.scrollWidth,
    winW: window.innerWidth,
    overflow: document.documentElement.scrollWidth > window.innerWidth,
  }));
  console.log(`${name}: ${info.docW}/${info.winW}px${info.overflow ? "  ⚠ HORIZONTAL OVERFLOW" : ""}`);
  await ctx.close();
}

const startTimer = async (page) => {
  await page.getByRole("button", { name: "▶ START", exact: true }).click();
  await page.getByTestId("timer-card").scrollIntoViewIfNeeded();
  await page.waitForTimeout(1200);
};

await shot("part5-mobile-390-home", { viewport: MOBILE, url: "?demo=performative&seed=1" });
await shot("part5-mobile-390-drawer", {
  viewport: MOBILE,
  url: "?demo=performative&seed=1",
  prepare: async (page) => {
    await page.getByTestId("open-drawer").click();
    await page.getByTestId("bot-drawer").waitFor();
  },
});
await shot("part5-mobile-390-timer-running", { viewport: MOBILE, url: "?demo=performative", prepare: startTimer });
await shot("part5-mobile-390-teachback", {
  viewport: MOBILE,
  url: "?demo=performative&seed=1",
  prepare: async (page) => {
    await page.getByTestId("open-teachback").click();
    await page.getByTestId("teachback-dialog").waitFor();
  },
});
await shot("part5-mobile-390-session-flow", {
  viewport: MOBILE,
  url: "?seed=0",
  prepare: async (page) => {
    await page.getByTestId("task-input").fill("study RAG embeddings, kal se pakka");
    await page.getByRole("button", { name: "Lock in task" }).click();
    await page.locator(".result-panel").waitFor();
    await page.locator(".transcript summary").click();
    await page.getByTestId("transcript").scrollIntoViewIfNeeded();
  },
});
await shot("part5-mobile-390-stats", {
  viewport: MOBILE,
  url: "?seed=0",
  prepare: async (page) => {
    await page.getByTestId("task-input").fill("study RAG embeddings, I keep scrolling");
    await page.getByRole("button", { name: "Lock in task" }).click();
    await page.locator(".result-panel").waitFor();
    const boxes = page.locator(".steps input[type=checkbox]");
    for (let i = 0; i < 3; i++) await boxes.nth(i).check();
    await page.getByRole("button", { name: "Later" }).click();
    await page.getByRole("tab", { name: /Stats/ }).click();
    await page.getByTestId("momentum-panel").scrollIntoViewIfNeeded();
  },
});

await shot("part5-desktop-1440-home", { viewport: DESKTOP, url: "?demo=performative&seed=1" });
await shot("part5-desktop-1440-drawer", {
  viewport: DESKTOP,
  url: "?demo=performative&seed=1",
  prepare: async (page) => {
    await page.getByTestId("open-drawer").click();
    await page.getByTestId("bot-drawer").waitFor();
  },
});
await shot("part5-desktop-1440-session-flow", {
  viewport: DESKTOP,
  url: "?seed=0",
  prepare: async (page) => {
    await page.getByTestId("task-input").fill("study RAG embeddings, kal se pakka");
    await page.getByRole("button", { name: "Lock in task" }).click();
    await page.locator(".result-panel").waitFor();
    await page.locator(".transcript summary").click();
  },
});
await shot("part5-desktop-1440-card-drop", {
  viewport: DESKTOP,
  url: "?seed=0",
  prepare: async (page) => {
    await page.getByTestId("task-input").fill("study RAG embeddings, I keep scrolling");
    await page.getByRole("button", { name: "Lock in task" }).click();
    await page.locator(".result-panel").waitFor();
    const boxes = page.locator(".steps input[type=checkbox]");
    for (let i = 0; i < 3; i++) await boxes.nth(i).check();
    await page.locator(".pack-modal").waitFor();
  },
});
await shot("part5-desktop-1440-stats", {
  viewport: DESKTOP,
  url: "?demo=locked&seed=1",
  prepare: async (page) => {
    await page.getByRole("tab", { name: /Stats/ }).click();
  },
});

await browser.close();
console.log(errors.length ? `ERRORS:\n${errors.join("\n")}` : "No console/page errors.");
if (errors.length) process.exitCode = 1;
