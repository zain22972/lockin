import { expect, test, type Page } from "@playwright/test";
import { mockApi } from "./mock-api";

const T0 = new Date("2026-12-25T10:00:00");

async function submitTask(page: Page) {
  await page.getByTestId("task-input").fill("study RAG embeddings, I keep scrolling");
  await page.getByTestId("cta-primary").click();
  await expect(page.locator(".result-panel")).toBeVisible();
}

test.describe("foreground check-ins, nudges and Teach Back prompts", () => {
  test("check-in fires on interval; answering gives +3 and a card; ignoring costs -3 after grace", async ({ page }) => {
    await page.clock.install({ time: T0 });
    await mockApi(page);
    await page.goto("/?seed=0&language=english");
    await submitTask(page);
    // Pause the timer so the user hasn't started yet and the 5m "Have you started?" check-in fires.
    await page.getByTestId("cta-primary").click();
    await expect(page.getByTestId("timer-card")).toHaveAttribute("data-phase", "paused");

    // 5 minutes later the first check-in dialog appears with its in-app toast.
    await page.clock.fastForward(5 * 60 * 1000 + 2000);
    const dialog = page.getByTestId("checkin-dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("Have you started?");
    // The pending -3 is only scheduled, not applied yet.
    await expect(page.getByTestId("momentum-score")).toHaveText("60");

    await dialog.getByRole("button", { name: "Yes, locked in!" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByTestId("momentum-score")).toHaveText("63");
    // Check-in answered queues a card drop through the central engine.
    await expect(page.getByTestId("open-card-drop")).toBeVisible();

    // Next interval: ignore it (later) and let the 2-minute grace elapse.
    await page.clock.fastForward(5 * 60 * 1000 + 2000);
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: /Remind me later/ }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByTestId("pending-checkin")).toBeVisible();

    await page.clock.fastForward(2 * 60 * 1000 + 2000);
    await expect(page.getByTestId("momentum-score")).toHaveText("60");
    await expect(page.getByTestId("pending-checkin")).toHaveCount(0);

    await page.getByRole("tab", { name: /More/ }).click();
    await page.getByTestId("more-tab-stats").click();
    const panel = page.getByTestId("momentum-panel");
    await expect(panel).toContainText("check-in answered");
    await expect(panel).toContainText("ignored check-in (grace elapsed)");
    await expect(panel.locator(".pending-item")).toHaveCount(0);
  });

  test("checklist completion schedules a Teach Back prompt that deep-links into the modal", async ({ page }) => {
    await page.clock.install({ time: T0 });
    await mockApi(page);
    await page.goto("/?seed=0&language=english");
    await submitTask(page);

    const boxes = page.locator(".steps input[type=checkbox]");
    for (let i = 0; i < 3; i++) await boxes.nth(i).check();
    await expect(page.getByTestId("open-card-drop")).toBeVisible();

    await page.clock.fastForward(31_000);
    const toast = page.locator(".roast-toast");
    await expect(toast).toBeVisible();
    await expect(toast).toContainText("Teach Back");
    await toast.locator(".roast-toast-cta").click();

    const dialog = page.getByTestId("teachback-dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("Teach Back — prove you actually got it");
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  });

  test("reloading applies overdue pending penalties from stored timestamps", async ({ page }) => {
    await page.clock.install({ time: T0 });
    await mockApi(page);
    await page.goto("/?seed=0");
    const stamp = T0.getTime();
    await page.evaluate((at) => {
      localStorage.setItem(
        "lockin_v2_momentum",
        JSON.stringify({
          version: 2,
          data: {
            score: 60,
            mood: "mid",
            slumpMin: null,
            recoveryAwarded: false,
            pauses: 0,
            pending: [{ id: 1, kind: "abandon", at, amount: -8 }],
            eventLog: [],
            seq: 1,
            lastReason: "abandon pending",
            lastChange: 0,
          },
        }),
      );
    }, stamp - 3 * 60 * 1000);

    await page.reload();
    await expect(page.getByTestId("momentum-score")).toHaveText("52");
    await page.getByRole("tab", { name: /More/ }).click();
    await page.getByTestId("more-tab-stats").click();
    await expect(page.getByTestId("momentum-panel")).toContainText("abandoned (grace elapsed)");
  });
});
