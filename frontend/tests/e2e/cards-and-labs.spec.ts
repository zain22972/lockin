import { expect, test } from "@playwright/test";
import { mockApi } from "./mock-api";

test("cards binder filters, 18-card codex, and inspect modal", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?seed=1&tab=cards");

  await expect(page.getByTestId("card-binder")).toBeVisible();
  await expect(page.locator(".binder-item")).toHaveCount(6);
  await expect(page.locator(".binder-sub")).toContainText("6/18 unique collected");

  // Filter by Legendary
  await page.getByRole("button", { name: "Legendary", exact: true }).click();
  await expect(page.locator(".binder-item")).toHaveCount(2);

  // Inspect an owned card: modal shows BACK TO BINDER (not ADD TO BINDER)
  await page.locator(".binder-item").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("button", { name: "BACK TO BINDER" })).toBeVisible();
  await page.getByRole("button", { name: "BACK TO BINDER" }).click();

  // Switch to Codex view with All rarities -> 18 cards total (6 owned + 12 locked)
  await page.getByRole("button", { name: "All", exact: true }).click();
  await page.getByRole("button", { name: /Codex \(18\)/ }).click();
  await expect(page.getByTestId("codex-grid")).toBeVisible();
  await expect(page.getByTestId("codex-card-locked")).toHaveCount(12);
});

test("sarvam labs document ai and voice agent skeletons work end-to-end", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?tab=labs");

  await expect(page.getByTestId("sarvam-labs")).toBeVisible();

  // Document AI skeleton parse -> send suggested task to Lock In
  await page.getByTestId("doc-ai-run").click();
  await expect(page.getByTestId("doc-ai-output")).toBeVisible();
  await expect(page.getByTestId("doc-ai-output")).toContainText("docai_mock_e2e01");

  // Voice Agent (Samvaad) blueprint & session skeleton
  await page.getByTestId("agent-run").click();
  await expect(page.getByTestId("agent-output")).toBeVisible();
  await expect(page.getByTestId("agent-output")).toContainText("samvaad_skel_e2e01");

  // Send parsed document task back to Lock In composer
  await page.getByTestId("doc-ai-send-task").click();
  await expect(page.getByTestId("task-input")).toHaveValue(/Study RAG Embeddings Notes/);
});
