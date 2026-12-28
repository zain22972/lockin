import { expect, test } from "@playwright/test";
import { mockApi } from "./mock-api";

test.describe("FTUX: onboarding, primary CTA, challenges, mobile & popups", () => {
  test("first visit onboarding: 3 steps, focus trap, Esc/Skip/Close, Try it, and persistence", async ({ page }) => {
    const calls = await mockApi(page);
    await page.goto("/?language=english");

    const tour = page.getByTestId("onboarding-tour");
    await expect(tour).toBeVisible();
    await expect(tour).toHaveAttribute("role", "dialog");
    await expect(tour).toHaveAttribute("aria-modal", "true");
    await expect.poll(() => page.evaluate(() => document.documentElement.style.overflow)).toBe("hidden");
    await expect.poll(() => page.evaluate(() => document.querySelector(".app")?.hasAttribute("inert") ?? false)).toBe(true);
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('[data-testid="onboarding-tour"]'))).toBe(true);
    await expect(page.locator(".toast-stack .toast, .roast-toast")).toHaveCount(0);

    // Step 1 -> 2 -> 3, Back -> 2, Tab focus stays trapped, Esc skips
    for (let step = 1; step <= 3; step += 1) {
      await expect(page.getByTestId("tour-skip")).toBeVisible();
      await expect(page.getByTestId("tour-close")).toBeVisible();
      if (step < 3) await page.getByTestId("tour-next").click();
    }
    await expect(page.getByTestId("tour-next")).toHaveText("Try it");
    await page.getByTestId("tour-back").click();
    await expect(tour).toHaveAttribute("data-step", "2");

    for (let i = 0; i < 8; i += 1) {
      await page.keyboard.press("Tab");
      const inside = await page.evaluate(() => !!document.activeElement?.closest('[data-testid="onboarding-tour"]'));
      expect(inside).toBe(true);
    }

    await page.keyboard.press("Escape");
    await expect(tour).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("lockin_onboarding_v1"))).toBe("1");
    expect(await page.evaluate(() => localStorage.getItem("lockin_onboarding_status"))).toBe("skipped");

    // Reload does not reopen
    await page.reload();
    await expect(page.getByTestId("home-fresh")).toBeVisible();
    await expect(page.getByTestId("onboarding-tour")).toHaveCount(0);
    expect(calls.filter((c) => c.path === "task")).toHaveLength(0);

    // Reopen via Customize -> Open Guide -> Try it
    await page.getByTestId("open-drawer").click();
    await page.getByTestId("open-guide").click();
    await expect(tour).toBeVisible();
    await page.getByTestId("tour-next").click();
    await page.getByTestId("tour-next").click();
    await page.getByTestId("tour-next").click();
    await expect(tour).toHaveCount(0);

    await expect(page.getByTestId("task-input")).toHaveValue("Study RAG, I keep scrolling");
    await expect(page.getByTestId("cta-primary")).toBeFocused();
    await expect(page.getByTestId("timer-card")).toHaveCount(0);
    expect(calls.filter((c) => c.path === "task")).toHaveLength(0);
  });

  test("onboarding works when localStorage fails, and skips for returning users", async ({ page }) => {
    await page.addInitScript(() => {
      Storage.prototype.getItem = () => {
        throw new Error("blocked");
      };
      Storage.prototype.setItem = () => {
        throw new Error("blocked");
      };
    });
    await mockApi(page);
    await page.goto("/?language=english");
    await expect(page.getByTestId("onboarding-tour")).toBeVisible();
    await page.getByTestId("tour-skip").click();
    await expect(page.getByTestId("home-fresh")).toBeVisible();
  });

  test("returning user with saved progress never sees onboarding", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        "lockin_v2_progress",
        JSON.stringify({ version: 2, data: { aura: 111, streak: 2, sessions: 1, lastSessionDate: "2026-12-20", cards: [] } }),
      );
    });
    await mockApi(page);
    await page.goto("/?language=english");
    await expect(page.getByTestId("home-fresh")).toBeVisible();
    await expect(page.getByTestId("onboarding-tour")).toHaveCount(0);
  });

  test("empty START focuses input + shows hint; CTA progresses & timer survives reload", async ({ page }) => {
    await mockApi(page, { language: "kannada" });
    await page.goto("/?seed=0&language=kannada");

    await page.getByTestId("cta-primary").click();
    await expect(page.getByTestId("start-hint")).toBeVisible();
    await expect(page.getByTestId("task-input")).toBeFocused();

    await page.getByTestId("task-input").fill("Study RAG embeddings tonight");
    await page.getByTestId("cta-primary").click();

    await expect(page.locator(".result-panel")).toBeVisible();
    await expect(page.getByTestId("plan-language")).toHaveText("Kannada (ಕನ್ನಡ)");
    await expect(page.getByTestId("timer-card")).toHaveAttribute("data-phase", "running");
    await expect(page.getByTestId("cta-primary")).toHaveAttribute("data-action", "pause");

    // Reload during running timer restores running timer
    await page.reload();
    await expect(page.getByTestId("timer-card")).toHaveAttribute("data-phase", "running");
    await expect(page.getByTestId("cta-primary")).toHaveAttribute("data-action", "pause");

    // Pause -> Finish -> ResultCard with WhatsApp, X, Copy, Challenge, no private task text
    await page.getByTestId("cta-primary").click();
    await expect(page.getByTestId("cta-primary")).toHaveAttribute("data-action", "finish");
    await page.getByTestId("cta-primary").click();

    const card = page.getByTestId("result-card");
    await expect(card).toBeVisible();
    await expect(page.getByTestId("share-whatsapp")).toBeVisible();
    await expect(page.getByTestId("share-x")).toBeVisible();
    await expect(page.getByTestId("share-copy")).toBeVisible();
    await expect(page.getByTestId("challenge-share")).toBeVisible();
    await expect(card).not.toContainText("Study RAG embeddings tonight");
    await expect(page.getByTestId("cta-primary")).toHaveAttribute("data-action", "share");
  });

  test("challenge links: valid new user, returning user, and expired/broken links", async ({ page }) => {
    await mockApi(page);
    const future = Math.floor(Date.now() / 1000) + 3 * 86_400;

    // Valid challenge for first-time user: gate first -> onboarding after accept -> outcome on finish
    await page.goto(`/?challenge=v1&code=LOCK-AB12&from=Zaid&score=55&exp=${future}`);
    await expect(page.getByTestId("challenge-gate")).toBeVisible();
    await expect(page.getByTestId("onboarding-tour")).toHaveCount(0);
    await expect(page.getByTestId("challenge-gate")).toContainText("LOCK-AB12");
    await expect(page.getByTestId("challenge-gate")).toContainText("55/100");
    await page.getByTestId("accept-challenge").click();
    await expect(page.getByTestId("onboarding-tour")).toBeVisible();
    await page.getByTestId("tour-skip").click();
    await expect(page.getByTestId("task-input")).toHaveValue("");

    await page.getByTestId("task-input").fill("Finish DBMS revision");
    await page.getByTestId("cta-primary").click();
    await expect(page.locator(".result-panel")).toBeVisible();
    await page.getByTestId("cta-secondary").click();
    await expect(page.getByTestId("challenge-outcome")).toContainText("Challenge cleared");

    // Expired & broken links for a fresh visitor show exact message
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    for (const q of [
      "/?challenge=v1&code=LOCK-AB12&from=Zaid&score=55&exp=1000000000",
      "/?challenge=v1&code=BAD&from=Zaid&score=55&exp=9999999999",
    ]) {
      await page.goto(q);
      await expect(page.getByTestId("challenge-expired-message")).toHaveText("This challenge expired. Start your own.");
      await page.getByTestId("start-own-challenge").click();
      await expect(page.getByTestId("challenge-gate")).toHaveCount(0);
      await expect(page.getByTestId("home-fresh")).toBeVisible();
    }
  });

  test("mobile 360x640 + 390x844: onboarding fits, >=44px tap targets, no overflow, toast never covers Share/Translate", async ({ page }) => {
    await mockApi(page);

    // Onboarding fits 360x640 without scrolling in Kannada, Telugu, Malayalam, English
    await page.setViewportSize({ width: 360, height: 640 });
    for (const lang of ["kannada", "telugu", "malayalam", "english"]) {
      await page.goto(`/?language=${lang}`);
      const dialog = page.getByTestId("onboarding-tour");
      await expect(dialog).toBeVisible();
      const fit = await dialog.evaluate((el) => ({
        scrollH: el.scrollHeight,
        clientH: el.clientHeight,
        overflowX: document.documentElement.scrollWidth > window.innerWidth,
      }));
      expect(fit.overflowX).toBe(false);
      expect(fit.scrollH).toBeLessThanOrEqual(fit.clientH + 2);
      await page.getByTestId("tour-skip").click();
      await page.evaluate(() => localStorage.clear());
    }

    // 360x640 across primary tabs: zero horizontal overflow and >=44px controls
    for (const vp of [
      { width: 360, height: 640 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      for (const tab of ["home", "cards", "squad", "more"]) {
        await page.goto(`/?seed=1&language=english&tab=${tab}`);
        const check = await page.evaluate(() => {
          const overflow = document.documentElement.scrollWidth > window.innerWidth;
          const small = [...document.querySelectorAll(".main-tab, .cta-primary, .customize-btn, .lang-chip, .quick-task-chip")].filter((el) => {
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0 && (r.width < 44 || r.height < 44);
          }).length;
          return { overflow, small };
        });
        expect(check.overflow).toBe(false);
        expect(check.small).toBe(0);
      }
    }

    // Popup/toast sits at top and never overlaps Translate or Share buttons on 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?seed=0&language=english&tab=home");
    await page.getByTestId("task-input").fill("Study RAG embeddings");
    await page.getByTestId("cta-primary").click();
    await page.getByTestId("more-options").locator("summary").first().click();
    const translateBtn = page.getByTestId("translate-plan-btn");
    await translateBtn.scrollIntoViewIfNeeded();
    await translateBtn.click();
    const toast = page.getByTestId("toast-stack").locator(".toast").first();
    await expect(toast).toBeVisible();
    const tb = await translateBtn.boundingBox();
    const toastBox = await toast.boundingBox();
    expect(tb && toastBox).toBeTruthy();
    if (tb && toastBox) {
      const overlaps =
        toastBox.x < tb.x + tb.width &&
        toastBox.x + toastBox.width > tb.x &&
        toastBox.y < tb.y + tb.height &&
        toastBox.y + toastBox.height > tb.y;
      expect(overlaps).toBe(false);
    }

    await page.getByTestId("cta-secondary").click();
    await page.getByTestId("share-copy").scrollIntoViewIfNeeded();
    await page.getByTestId("share-copy").click();
    await expect(toast).toBeVisible();
    const copyBox = await page.getByTestId("share-copy").boundingBox();
    const copyToastBox = await toast.boundingBox();
    if (copyBox && copyToastBox) {
      const overlaps =
        copyToastBox.x < copyBox.x + copyBox.width &&
        copyToastBox.x + copyToastBox.width > copyBox.x &&
        copyToastBox.y < copyBox.y + copyBox.height &&
        copyToastBox.y + copyToastBox.height > copyBox.y;
      expect(overlaps).toBe(false);
    }
  });
});
