import { expect, test } from "@playwright/test";
import { mockApi } from "./mock-api";

test.describe("toast lifecycle + visit counter", () => {
  test("Copy toast is a rounded card (not a circle) and disappears on its own", async ({ page }) => {
    await mockApi(page);
    await page.goto("/?seed=0&language=english&tab=home");
    await page.getByTestId("task-input").fill("Study six DBMS questions in four hours");
    await page.getByTestId("cta-primary").click();
    await expect(page.locator(".result-panel")).toBeVisible();
    await page.getByTestId("cta-secondary").click();
    await expect(page.getByTestId("result-card")).toBeVisible();
    await page.getByTestId("share-copy").click();
    const toast = page.getByTestId("toast-stack").locator(".toast").first();
    await expect(toast).toBeVisible();
    const radius = await toast.evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius));
    expect(radius).toBeLessThanOrEqual(20);
    await expect(toast).toBeHidden({ timeout: 6000 });
  });

  test("toast still auto-dismisses while the focus timer re-renders every second", async ({ page }) => {
    await mockApi(page);
    await page.goto("/?seed=0&language=english&tab=home");
    await page.getByTestId("task-input").fill("Study DBMS indexing for 25 minutes");
    await page.getByTestId("cta-primary").click();
    await expect(page.getByTestId("timer-card")).toHaveAttribute("data-phase", "running");
    await page.waitForTimeout(1500); // timer now re-renders App every second
    await page.evaluate(() =>
      (window as unknown as { __lockinToast: (t: string) => void }).__lockinToast(
        "🎙 Heard: “a really long dictation that should still vanish on its own”",
      ),
    );
    await expect(page.getByTestId("toast-stack").locator(".toast").first()).toBeVisible();
    await expect(page.getByTestId("toast-stack").locator(".toast").first()).toBeHidden({ timeout: 8000 });
  });

  test("footer shows the visit counter", async ({ page }) => {
    await mockApi(page);
    await page.goto("/?seed=0&language=english&tab=home");
    const counter = page.getByTestId("visit-counter");
    await expect(counter).toContainText("1,234 visits");
    await expect(counter).toContainText("321 people");
    await expect(counter).toContainText("42 today");
  });
});
