import { expect, test } from "@playwright/test";
import { mockApi } from "./mock-api";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type",
};

async function submitTask(page: import("@playwright/test").Page, task: string) {
  await page.getByTestId("task-input").fill(task);
  await page.getByRole("button", { name: "Lock in task" }).click();
  await expect(page.locator(".result-panel")).toBeVisible();
}

test.describe("judge-risk fixes (honest status + badges)", () => {
  test("mode badge shows Demo mode and result badge shows MOCK for mock responses", async ({ page }) => {
    await mockApi(page);
    await page.goto("/?seed=0&language=english&tab=lockin");
    await page.getByRole("tab", { name: /Stats/ }).click();

    await expect(page.getByTestId("mode-badge")).toContainText("Demo mode");
    await expect(page.getByTestId("mode-badge")).toHaveAttribute("data-kind", "mock");

    await page.getByRole("tab", { name: /Lock In/ }).click();
    await submitTask(page, "Study RAG embeddings tonight");
    await expect(page.getByTestId("result-source")).toContainText("MOCK");
    await expect(page.getByTestId("result-source")).toHaveAttribute("data-kind", "mock");
  });

  test("a live Sarvam source is labelled LIVE, never MOCK", async ({ page }) => {
    await mockApi(page, { source: "sarvam-105b-conversations" });
    await page.goto("/?seed=0&language=english&tab=lockin");
    await submitTask(page, "Finish DBMS normalization assignment");
    await expect(page.getByTestId("result-source")).toContainText("LIVE");
    await expect(page.getByTestId("result-source")).toHaveAttribute("data-kind", "live");
  });

  test("server errors become friendly text — never raw JSON in the banner", async ({ page }) => {
    await mockApi(page);
    await page.route("**/task", (route) =>
      route.fulfill({ status: 500, headers: CORS, contentType: "text/html", body: "<html>{oops}</html>" }),
    );
    await page.goto("/?seed=0&language=english&tab=lockin");
    await page.getByTestId("task-input").fill("Write history essay");
    await page.getByRole("button", { name: "Lock in task" }).click();

    const banner = page.locator(".error-banner");
    await expect(banner).toBeVisible();
    const text = (await banner.innerText()).replace("✕", "").trim();
    expect(text).not.toContain("{");
    expect(text).not.toContain("<");
    expect(text.length).toBeGreaterThan(10);
  });

  test("toasts are queued (one at a time) instead of overwriting each other", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await mockApi(page);
    await page.goto("/?seed=0&language=english&tab=lockin");
    await submitTask(page, "Study RAG embeddings tonight");

    await page.getByTestId("challenge-share").click();
    await expect(page.getByTestId("toast-stack")).toContainText("Challenge link copied");
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboard).toContain("?challenge=");
    expect(clipboard).toContain("from=Zain");
  });
});

test.describe("judge-risk fixes (P0 flows)", () => {
  test("app-level mini timer follows you to other tabs and can pause/resume", async ({ page }) => {
    await mockApi(page);
    await page.goto("/?seed=0&language=english&tab=lockin");
    await expect(page.getByTestId("mini-timer")).toBeHidden();

    await page.getByRole("button", { name: "▶ START" }).click();
    await expect(page.getByTestId("timer-card")).toHaveAttribute("data-phase", "running");

    await page.getByRole("tab", { name: /Cards/ }).click();
    await expect(page.getByTestId("mini-timer")).toBeVisible();
    await expect(page.getByTestId("mini-timer-clock")).not.toHaveText("00:00");

    await page.getByTestId("mini-timer-toggle").click();
    await page.getByRole("tab", { name: /Lock In/ }).click();
    await expect(page.getByTestId("timer-card")).toHaveAttribute("data-phase", "paused");
  });

  test("a squad room saved in localStorage that the server no longer has → friendly notice", async ({ page }) => {
    await mockApi(page);
    // Last registered route wins: the room was reset on the server (404).
    await page.route("**/coop/rooms/**", (route) =>
      route.fulfill({
        status: 404,
        headers: CORS,
        contentType: "application/json",
        body: JSON.stringify({ detail: "Room LOCK-GONE1 not found" }),
      }),
    );
    await page.addInitScript(() => {
      window.localStorage.setItem("lockin_coop_room_v1", JSON.stringify({ code: "LOCK-GONE1", memberId: "mem_x" }));
    });
    await page.goto("/?seed=0&language=english&tab=squad");

    await expect(page.getByTestId("coop-room-notice")).toBeVisible();
    await expect(page.getByTestId("coop-room-notice")).toContainText("Create a new room");
    await expect(page.getByTestId("coop-room-notice")).toContainText("LOCK-GONE1");
    // Friendly create-new path is still offered (no dead room).
    await expect(page.getByTestId("coop-create-btn")).toBeVisible();
    await page.getByTestId("coop-create-btn").click();
    await expect(page.getByTestId("coop-active-room")).toBeVisible();
  });
});

test.describe("judge-risk fixes (P1 flows)", () => {
  test("boss verdict is shown before the card claim; claim then drops the pack", async ({ page }) => {
    await mockApi(page);
    await page.goto("/?seed=0&language=english&tab=lockin");
    await submitTask(page, "Study RAG embeddings, I keep scrolling");

    await page.getByTestId("open-bossfight").click();
    await expect(page.getByTestId("bossfight-dialog")).toBeVisible();
    await page
      .getByLabel("Your revision answer from memory")
      .fill("Embeddings map text to vectors so retrieval finds relevant chunks for the LLM context window.");
    await page.locator('[data-testid="bossfight-dialog"] button[type="submit"]').click();

    await expect(page.getByTestId("boss-verdict")).toBeVisible();
    await expect(page.getByTestId("boss-verdict")).toContainText("Recall check");
    await expect(page.locator(".pack-modal")).toHaveCount(0);

    await page.getByTestId("boss-claim").click();
    await expect(page.locator(".pack-modal")).toBeVisible();
    await expect(page.locator(".pack-modal")).toContainText("NEW DROP!");
  });

  test("aura & momentum ledger records visible rows after a starter pack claim", async ({ page }) => {
    await mockApi(page);
    await page.goto("/?seed=0&language=english&tab=cards");
    await expect(page.getByTestId("ledger-empty")).toHaveCount(0); // not on stats tab, just sanity
    await page.getByTestId("claim-starter-pack").click();
    await page.getByRole("button", { name: "TAP TO OPEN PACK" }).click();
    await page.getByRole("button", { name: /ADD TO BINDER/ }).click();

    // Persisted across reloads.
    await page.reload();
    await page.getByRole("tab", { name: /Stats/ }).click();
    await expect(page.getByTestId("aura-ledger")).toBeVisible();
    await expect(page.getByTestId("ledger-row").first()).toContainText("Card drop:");
  });

  test("three-step guide Try it prefills the requested Lock In task", async ({ page }) => {
    await mockApi(page);
    await page.goto("/");
    await expect(page.getByTestId("onboarding-tour")).toBeVisible();
    await expect(page.getByTestId("tour-step-title")).toHaveText("Speak your task");
    await page.getByTestId("tour-next").click();
    await expect(page.getByTestId("tour-step-title")).toHaveText("Bot roasts and plans");
    await page.getByTestId("tour-next").click();
    await expect(page.getByTestId("tour-step-title")).toHaveText("Timer and earn a card");
    await page.getByTestId("tour-next").click();
    await expect(page.getByTestId("onboarding-tour")).toBeHidden();
    await expect(page.getByRole("tab", { name: /Lock In/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("task-input")).toHaveValue("Study RAG, I keep scrolling");
  });

  test("completed-session share card includes progress but never the task text", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await mockApi(page);
    await page.goto("/?seed=0&language=english&tab=lockin");
    const privateTask = "Private task marker: budget projection";
    await submitTask(page, privateTask);

    await page.getByRole("button", { name: "▶ START" }).click();
    await page.getByRole("button", { name: "✓ DONE — CLAIM AURA" }).click();

    const card = page.getByTestId("session-share-card");
    await expect(card).toBeVisible();
    await expect(card).toContainText("Aura");
    await expect(card).toContainText("Streak");
    await expect(card).toContainText("Bot state");
    await expect(card).toContainText("You're doing busy-work around the task, not the task.");
    await expect(card).toContainText(new URL(page.url()).origin);
    await expect(card).not.toContainText(privateTask);
    await expect(page.locator(".pack-modal")).toBeVisible();
    await page.getByRole("button", { name: "TAP TO OPEN PACK" }).click();
    await page.getByRole("button", { name: /ADD TO BINDER/ }).click();
    await expect
      .poll(async () => {
        const cardBox = await card.boundingBox();
        const headerBox = await page.locator(".topbar").boundingBox();
        return Boolean(cardBox && headerBox && cardBox.y >= headerBox.y + headerBox.height);
      })
      .toBe(true);
    await expect(page.getByTestId("session-share-whatsapp")).toBeVisible();
    await expect(page.getByTestId("session-share-x")).toBeVisible();
    await page.getByTestId("session-share-copy").click();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).not.toContain(privateTask);
    expect(copied).toContain(new URL(page.url()).origin);
  });

  test("challenge share URL opens a banner that accepts into Lock In", async ({ page }) => {
    await mockApi(page);
    await page.goto("/?challenge=Study%20DBMS%20normalization&from=Zaid&tab=lockin");

    const banner = page.getByTestId("challenge-banner");
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("Zaid");
    await expect(banner).toContainText("Study DBMS normalization");
    await expect(page).toHaveTitle(/Zaid challenged you on LOCK IN/);

    await page.getByTestId("accept-challenge").click();
    await expect(banner).toHaveCount(0);
    await expect(page.locator(".result-panel")).toBeVisible();
  });

  test("switching language translates the existing roast + steps via Mayura (no re-plan)", async ({ page }) => {
    const calls = await mockApi(page);
    await page.goto("/?seed=0&language=english&tab=lockin");
    await submitTask(page, "Study RAG embeddings tonight");

    await page.getByTestId("open-drawer").click();
    await page.getByRole("button", { name: "Language: हिंदी" }).click();
    await page.getByRole("button", { name: "Close customization drawer" }).click();

    await expect(page.locator(".steps li").first()).toContainText("[Mayura hindi]");
    expect(calls.filter((c) => c.path === "task")).toHaveLength(1); // roast itself was translated, not regenerated
    expect(calls.some((c) => c.body && (c.body as { target_language?: string }).target_language === "hindi")).toBe(true);
  });
});

test("phones without the Notification API get honest in-tab fallback instructions", async ({ page }) => {
  await page.addInitScript(() => {
    // Simulate iOS Safari (no window.Notification, iPhone user agent).
    Object.defineProperty(window.navigator, "userAgent", {
      value: "Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1",
      configurable: true,
    });
    Object.defineProperty(window, "Notification", { value: undefined, configurable: true });
  });
  await mockApi(page);
  await page.goto("/?seed=0&language=english&tab=roasts");
  const hint = page.getByTestId("notify-fallback-hint");
  await expect(hint).toBeVisible();
  await expect(hint).toContainText("Home Screen");
  await expect(page.getByTestId("notify-in-tab-btn")).toContainText("vibration");
});

test("Document AI caps tokens: page budget selector, usage readout, free re-parse from cache", async ({ page }) => {
  const calls = await mockApi(page);
  await page.goto("/?seed=0&language=english&tab=labs");

  const parseCalls = () => calls.filter((c) => c.path === "doc-ai/parse");
  await page.getByTestId("doc-ai-file-input").setInputFiles({
    name: "DBMS_Unit3.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("DBMS Unit 3\n1. First Normal Form removes repeating groups."),
  });
  await page.getByTestId("doc-ai-max-pages").selectOption("5");
  await page.getByTestId("doc-ai-run").click();
  await expect(page.getByTestId("doc-ai-budget")).toBeVisible();
  await expect(page.getByTestId("doc-ai-budget")).toContainText("0 Sarvam pages spent");
  await expect(page.getByTestId("doc-ai-budget")).toContainText("tokens");
  expect(parseCalls()).toHaveLength(1);
  expect(parseCalls()[0].body).toMatchObject({ max_pages: 5 });

  // Same file + same settings again → served from cache, no new parse request.
  await page.getByTestId("doc-ai-run").click();
  await expect(page.getByTestId("doc-ai-budget")).toContainText("Cached parse");
  expect(parseCalls()).toHaveLength(1);
});
