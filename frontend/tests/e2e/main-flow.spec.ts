import { expect, test } from "@playwright/test";
import { mockApi } from "./mock-api";

test.describe("main Lock In journey", () => {
  test("task -> checklist -> card drop -> Teach Back -> persistence", async ({ page }) => {
    const calls = await mockApi(page);
    await page.goto("/?seed=0");

    await expect(page.getByTestId("momentum-score")).toHaveText("60");

    // 1. Submit a task that also reads like an excuse.
    await page.getByTestId("task-input").fill("study RAG embeddings, kal se pakka");
    await page.getByTestId("cta-primary").click();
    await expect(page.locator(".result-panel")).toBeVisible();
    await expect(page.locator(".steps li")).toHaveCount(3);

    // Voice/persona/tier forwarded to the backend.
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      path: "task",
      body: {
        task: "study RAG embeddings, kal se pakka",
        roast_tier: "clean",
        swear_filter: true,
        persona: "sharp_funny",
        character: "male",
      },
    });

    // 2. More options + Transcript are collapsed by default, then show prompts + excuse caught + bot reply.
    const moreOptions = page.getByTestId("more-options");
    await expect(moreOptions).not.toHaveAttribute("open", "");
    await moreOptions.locator("summary").first().click();
    const transcript = page.getByTestId("transcript");
    await expect(transcript).not.toHaveAttribute("open", "");
    await transcript.locator("summary").click();
    await expect(transcript).toContainText("4 entries");
    await expect(transcript.locator(".kind-excuse_caught")).toContainText("Excuse caught");
    await expect(transcript.locator(".kind-user_prompt")).toContainText("study RAG embeddings, kal se pakka");
    await expect(transcript.locator(".kind-bot_reply")).toContainText("busy-work");

    // 3. Tick all three steps: +15 momentum and an in-flow card drop CTA (plus first-step box hides).
    const boxes = page.locator(".steps input[type=checkbox]");
    for (let i = 0; i < 3; i++) await boxes.nth(i).check();
    await expect(page.getByTestId("first-step")).toHaveCount(0);
    await expect(page.getByTestId("momentum-score")).toHaveText("75");
    await page.getByTestId("open-card-drop").click();
    await expect(page.locator(".pack-modal")).toBeVisible();
    await expect(page.locator(".pack-title")).toHaveText("NEW DROP!");
    await page.getByRole("button", { name: "TAP TO OPEN PACK" }).click();
    await expect(page.locator(".pack-rarity-text")).toContainText("PULL!");
    await page.getByRole("button", { name: /ADD TO BINDER/ }).click();
    await expect(page.locator(".pack-modal")).toHaveCount(0);

    // 4. Teach Back: weak answer fails, grounded answer passes (+10 momentum + card).
    await page.getByTestId("open-teachback").click();
    const dialog = page.getByTestId("teachback-dialog");
    await expect(dialog).toBeVisible();
    await dialog.locator("textarea").fill("I learned a lot of things today honestly");
    await dialog.getByRole("button", { name: "Check my explanation" }).click();
    await expect(dialog.locator(".teachback-feedback.fail")).toContainText("Connect it to the task");
    await dialog
      .locator("textarea")
      .fill("Embeddings turn each passage into vectors so retrieval finds the prompt passage before the model answers.");
    await dialog.getByRole("button", { name: "Check my explanation" }).click();
    await expect(dialog).toContainText("Teach Back passed");
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await page.getByTestId("open-card-drop").click();
    await expect(page.locator(".pack-modal")).toBeVisible();
    await page.getByRole("button", { name: "Later" }).click();
    await expect(page.getByTestId("momentum-score")).toHaveText("85");
    await expect(page.getByTestId("open-teachback")).toContainText("Teach Back passed");

    // 5. Cards and momentum survive a reload without duplicating awards.
    await page.reload();
    await expect(page.getByTestId("momentum-score")).toHaveText("85");
    await page.getByRole("tab", { name: /Cards/ }).click();
    await expect(page.locator(".binder-item")).toHaveCount(2);
    await page.getByRole("tab", { name: /More/ }).click();
    await page.getByTestId("more-tab-stats").click();
    await expect(page.getByTestId("momentum-panel")).toContainText("task checked");
    await expect(page.getByTestId("momentum-panel")).toContainText("Teach Back passed");
  });

  test("voice task logs heard transcript and excuse", async ({ page }) => {
    const calls = await mockApi(page);
    await page.goto("/?seed=0&language=english");

    // Headless Chromium has no mic; fake a MediaRecorder + getUserMedia so the voice path runs.
    await page.addInitScript(() => {
      class FakeRecorder {
        mimeType = "audio/webm";
        ondataavailable: ((e: { data: Blob }) => void) | null = null;
        onstop: (() => void) | null = null;
        start() {
          setTimeout(() => this.ondataavailable?.({ data: new Blob(["fake-audio"], { type: "audio/webm" }) }), 10);
        }
        stop() {
          setTimeout(() => this.onstop?.(), 10);
        }
      }
      Object.defineProperty(window, "MediaRecorder", { value: FakeRecorder, configurable: true });
      Object.defineProperty(navigator, "mediaDevices", {
        value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) },
        configurable: true,
      });
    });

    await page.goto("/?seed=0&language=english");
    await page.getByRole("button", { name: "Record voice task" }).click();
    await page.getByRole("button", { name: "Stop recording" }).click();
    await expect(page.locator(".result-panel")).toBeVisible();
    await expect(page.locator(".heard")).toContainText("plan my DBMS revision, kal se pakka");

    await page.getByTestId("more-options").locator("summary").first().click();
    await page.getByTestId("transcript").locator("summary").click();
    const transcript = page.getByTestId("transcript");
    await expect(transcript.locator(".kind-voice_task")).toContainText("plan my DBMS revision, kal se pakka");
    await expect(transcript.locator(".kind-excuse_caught")).toContainText("Excuse caught");

    expect(calls.some((c) => c.path === "voice-task")).toBe(true);
  });

  test("roast voice preview passes speaker and persona for the selected bot", async ({ page }) => {
    const calls = await mockApi(page);
    await page.goto("/?seed=0");
    await page.getByTestId("open-drawer").click();
    const drawer = page.getByTestId("bot-drawer");
    await drawer.getByRole("button", { name: /Female bot/ }).click();
    await drawer.getByRole("button", { name: /हिन्दी|हिंदी/i }).click();
    await drawer.getByTestId("customize-preview-voice").click();
    await expect.poll(() => calls.filter((c) => c.path === "roast-voice").length).toBe(1);
    expect(calls.find((c) => c.path === "roast-voice")?.body).toMatchObject({
      persona: "supportive_tough_love",
      character: "female",
      speaker: "aparna_hi_customer",
    });
  });
});
