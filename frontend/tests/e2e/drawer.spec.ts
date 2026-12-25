import { expect, test } from "@playwright/test";
import { mockApi } from "./mock-api";

test.describe("bot customization drawer", () => {
  test("accessible drawer: focus trap, Escape restores focus, per-bot wardrobe persists", async ({ page }) => {
    await mockApi(page);
    await page.goto("/?demo=performative");

    const trigger = page.getByTestId("open-drawer");
    await trigger.click();
    const drawer = page.getByTestId("bot-drawer");
    await expect(drawer).toBeVisible();
    await expect(drawer).toHaveAttribute("role", "dialog");
    await expect(drawer).toHaveAttribute("aria-modal", "true");

    // Initial focus lands inside the drawer.
    await expect
      .poll(() => page.evaluate(() => !!document.activeElement?.closest("[data-testid='bot-drawer']")))
      .toBe(true);

    // Tab stays trapped inside the drawer.
    for (let i = 0; i < 14; i++) {
      await page.keyboard.press("Tab");
      const inside = await page.evaluate(() => !!document.activeElement?.closest("[data-testid='bot-drawer']"));
      expect(inside).toBe(true);
    }

    // Edit the male bot's look + vibe.
    await drawer.getByRole("button", { name: "Round" }).click();
    await drawer.getByRole("switch", { name: "Hoodie" }).click();
    await drawer.getByRole("switch", { name: "Headphones" }).click();
    await drawer.getByRole("button", { name: "Aura colour #6bd6ff" }).click();
    await drawer.getByRole("button", { name: "Sunset" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "sunset");
    await drawer.getByRole("button", { name: "Mild / Spicy" }).click();
    await drawer.getByRole("button", { name: "1m" }).click();

    const mascot = page.locator(".stage .mascot");
    await expect(mascot).toHaveAttribute("data-custom-glasses", "round");
    await expect(mascot).toHaveAttribute("data-custom-hoodie", "true");
    await expect(mascot).toHaveAttribute("data-custom-headphones", "false");
    await expect(mascot).toHaveAttribute("data-custom-aura", "#6bd6ff");

    // Escape closes and returns focus to the trigger.
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
    await expect(trigger).toBeFocused();

    // Settings + look survive reload.
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "sunset");
    await expect(page.locator(".stage .mascot")).toHaveAttribute("data-custom-glasses", "round");

    // Female bot keeps her own default look.
    await page.getByTestId("open-drawer").click();
    await drawer.getByRole("button", { name: /Female bot/ }).click();
    await expect(page.locator(".stage .mascot")).toHaveAttribute("data-custom-glasses", "shades");
    await expect(page.locator(".stage .mascot")).toHaveAttribute("data-custom-hoodie", "false");

    // Switching back restores the male bot's saved look.
    await drawer.getByRole("button", { name: /Male bot/ }).click();
    await expect(page.locator(".stage .mascot")).toHaveAttribute("data-custom-glasses", "round");
    await drawer.getByRole("button", { name: "Clean" }).click();
    await expect(drawer.getByRole("button", { name: "Clean" })).toHaveAttribute("aria-pressed", "true");
    await drawer.getByRole("button", { name: "Midnight" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "midnight");
  });

  test("Cooked tier locks wardrobe with a reason but keeps other controls usable", async ({ page }) => {
    await mockApi(page);
    await page.goto("/?demo=cooked&seed=0");

    await page.getByTestId("open-drawer").click();
    const drawer = page.getByTestId("bot-drawer");
    await expect(drawer.getByTestId("wardrobe-locked")).toContainText("Cooked bots can't dress up");
    await expect(drawer.locator("fieldset")).toHaveAttribute("disabled", "");
    await expect(drawer.locator("fieldset")).toHaveJSProperty("disabled", true);
    await expect(drawer.getByRole("button", { name: "Round" })).toBeDisabled();
    await expect(page.locator(".stage .mascot")).toHaveAttribute("data-custom-glasses", "locked");
    await expect(page.locator(".stage .mascot")).toHaveAttribute("data-animation", "idle");

    // Non-wardrobe controls still work in Cooked.
    await drawer.getByRole("button", { name: /Unfiltered/ }).click();
    await expect(drawer.getByRole("button", { name: /Unfiltered/ })).toHaveAttribute("aria-pressed", "true");
    await drawer.getByRole("button", { name: "Neon" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "neon");

    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
  });

  test("overlay backdrop click closes the drawer", async ({ page }) => {
    await mockApi(page);
    await page.goto("/?demo=locked");
    await page.getByTestId("open-drawer").click();
    await expect(page.getByTestId("bot-drawer")).toBeVisible();
    await page.locator(".drawer-backdrop").click({ position: { x: 10, y: 10 } });
    await expect(page.getByTestId("bot-drawer")).toHaveCount(0);
  });
});
