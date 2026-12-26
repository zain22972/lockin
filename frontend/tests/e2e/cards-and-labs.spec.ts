import { expect, test } from "@playwright/test";
import { mockApi } from "./mock-api";

test("30-card binder filters, series 2 search, locked preview, and starter pack", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?seed=1&tab=cards");

  await expect(page.getByTestId("card-binder")).toBeVisible();
  await expect(page.locator(".binder-item")).toHaveCount(6);
  await expect(page.locator(".binder-sub")).toContainText("6/30 unique collected");

  // Filter by Legendary
  await page.getByRole("button", { name: "Legendary", exact: true }).click();
  await expect(page.locator(".binder-item")).toHaveCount(2);

  // Inspect an owned card: modal shows BACK TO BINDER (not ADD TO BINDER)
  await page.locator(".binder-item").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("button", { name: "BACK TO BINDER" })).toBeVisible();
  await page.getByRole("button", { name: "BACK TO BINDER" }).click();

  // Switch to Available (30) view with All rarities -> 30 cards total (6 owned + 24 locked)
  await page.getByRole("button", { name: "All", exact: true }).click();
  await page.getByRole("button", { name: /Available \(30\)/ }).click();
  await expect(page.getByTestId("codex-grid")).toBeVisible();
  await expect(page.getByTestId("codex-card-locked")).toHaveCount(24);

  // Search for a Series 2 Kitchen card and click to view its Unlock Preview
  await page.getByTestId("binder-search").fill("Biryani");
  await expect(page.getByTestId("codex-card-locked")).toHaveCount(1);
  await page.locator(".codex-slot-locked").first().click();
  await expect(page.getByRole("dialog")).toContainText("HOW TO UNLOCK THIS CARD");
  await page.getByRole("button", { name: "BACK TO BINDER" }).click();

  // Claim Free Starter Pack
  await page.getByTestId("claim-starter-pack").click();
  await expect(page.locator(".pack-modal")).toContainText("NEW DROP!");
  await page.getByRole("button", { name: "TAP TO OPEN PACK" }).click();
  await page.getByRole("button", { name: /ADD TO BINDER/ }).click();
});

test("always-visible Lock In checklist + Agentic Cooking Plan auto-starts timer", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");

  // First visit to bare / opens the Guided Onboarding Tour pop-up with Next & Skip options
  await expect(page.getByTestId("onboarding-tour")).toBeVisible();
  await page.getByTestId("tour-next").click();
  await expect(page.getByTestId("onboarding-tour")).toContainText("STEP 2 OF 5");
  await page.getByTestId("tour-skip").click();
  await expect(page.getByTestId("onboarding-tour")).toBeHidden();

  // Guide button in the top bar can reopen the tour anytime
  await page.getByTestId("open-guide").click();
  await expect(page.getByTestId("onboarding-tour")).toBeVisible();
  await page.getByTestId("tour-skip").click();

  // Bare / opens the on-brand Landing Page with 7-language preview & 11-product Sarvam roadmap
  await expect(page.getByTestId("landing-page")).toBeVisible();
  await expect(page.getByTestId("landing-sarvam-roadmap")).toContainText("Sarvam Prism");

  // Switch to Kannada, Malayalam, and Telugu on the Landing Page and verify native script bubbles
  await page.getByTestId("landing-lang-kannada").click();
  await expect(page.getByTestId("landing-preview-bubble")).toContainText("kn-IN");
  await page.getByTestId("landing-lang-malayalam").click();
  await expect(page.getByTestId("landing-preview-bubble")).toContainText("ml-IN");
  await page.getByTestId("landing-lang-telugu").click();
  await expect(page.getByTestId("landing-preview-bubble")).toContainText("te-IN");
  await page.getByTestId("landing-lang-hyderabadi").click();

  // Enter the Lock In workspace from the Landing Page hero CTA
  await page.getByTestId("landing-enter-app").click();

  // Pre-Flight Lock In Checklist is visible immediately on load
  const checklist = page.getByTestId("lockin-checklist");
  await expect(checklist).toBeVisible();
  await expect(checklist.locator(".preflight-steps li")).toHaveCount(3);

  // Add a custom Pre-Flight item
  await page.getByTestId("preflight-add-input").fill("Fill water bottle");
  await page.getByTestId("preflight-add-btn").click();
  await expect(checklist.locator(".preflight-steps li")).toHaveCount(4);

  // Ask the Agentic Planner for a cooking plan
  await page.getByTestId("agentic-input").fill("Help me make a 35 min Hyderabadi chicken biryani cooking plan");
  await page.getByTestId("agentic-build-btn").click();

  const planOut = page.getByTestId("agentic-plan-output");
  await expect(planOut).toBeVisible();
  await expect(planOut).toContainText("COOKING PLAN · 35 MIN");
  await expect(planOut).toContainText("Ingredients & Kitchen Prep");

  // Launch plan & auto-start timer!
  await page.getByTestId("agentic-start-now").click();

  await expect(page.locator(".result-panel")).toBeVisible();
  await expect(page.getByTestId("plan-prep-box")).toBeVisible();
  await expect(page.locator(".steps li")).toHaveCount(3);
  await expect(page.getByTestId("timer-card")).toHaveAttribute("data-phase", "running");
});

test("multi-person Co-op Lock In Squad room create, add buddy, and nudge", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?tab=squad");

  await expect(page.getByTestId("coop-panel")).toBeVisible();
  await page.getByTestId("coop-create-btn").click();

  await expect(page.getByTestId("coop-active-room")).toBeVisible();
  await expect(page.getByTestId("coop-room-code")).toHaveText("LOCK-E2E1");
  await expect(page.getByTestId("coop-member")).toHaveCount(1);

  // Add Demo Buddy so a second person joins the room
  await page.getByTestId("coop-demo-buddy-btn").click();
  await expect(page.getByTestId("coop-member")).toHaveCount(2);

  // Send a squad nudge
  await page.getByTestId("coop-nudge-input").fill("No reels until step 3!");
  await page.getByTestId("coop-nudge-send").click();
  await expect(page.getByTestId("coop-nudge-feed")).toContainText("No reels until step 3!");

  // Switch back to Lock In tab -> live Co-op room banner stays visible
  await page.getByRole("tab", { name: /Lock In/ }).click();
  await expect(page.getByTestId("coop-live-banner")).toContainText("LOCK-E2E1");
});

test("sarvam labs document ai and voice agent skeletons work end-to-end", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?tab=labs");

  await expect(page.getByTestId("sarvam-labs")).toBeVisible();

  // Document AI skeleton parse -> send suggested task to Lock In
  await page.getByTestId("doc-ai-file-input").setInputFiles({
    name: "DBMS_Unit3.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("DBMS Unit 3\n1. First Normal Form removes repeating groups.\n2. BCNF eliminates partial dependencies."),
  });
  await expect(page.getByTestId("doc-ai-dropzone")).toContainText("DBMS_Unit3.txt");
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

test("sarvam prism teach back, mayura translation, and dictate brain-dump to checklist", async ({ page }) => {
  await mockApi(page);

  // 1) Sarvam Dictate in Labs -> clean brain-dump -> load checklist into Lock In
  await page.goto("/?tab=labs");
  await expect(page.getByTestId("dictate-panel")).toBeVisible();
  await page.getByTestId("dictate-run").click();
  await expect(page.getByTestId("dictate-output")).toContainText("Cleaned Brain-Dump Notes");

  // Also verify Mayura 1-click Doc AI translation
  await page.getByTestId("doc-ai-run").click();
  await page.getByTestId("doc-ai-translate").click();
  await expect(page.getByTestId("doc-ai-translated")).toContainText("[Mayura");

  // Load Dictate checklist into Lock In
  await page.getByTestId("dictate-launch-checklist").click();
  await expect(page.locator(".result-panel")).toBeVisible();
  await expect(page.locator(".steps li")).toHaveCount(2);

  // 2) Mayura 1-click Plan Translate on active plan
  await page.getByTestId("translate-plan-btn").click();
  await expect(page.locator(".steps li").first()).toContainText("[Mayura");

  // 3) Sarvam Prism Teach Back probability meter & Epic Boost
  await page.getByTestId("open-teachback").click();
  await page.getByLabel("Your explanation in your own words").fill(
    "BCNF removes transitive and partial dependencies so every determinant in a relational table is a candidate key.",
  );
  await page.locator('[data-testid="teachback-dialog"] button[type="submit"]').click();
  await expect(page.getByTestId("prism-meter")).toContainText("sarvam-prism");
  await expect(page.getByTestId("prism-meter")).toContainText("89%");
  await expect(page.getByTestId("prism-meter")).toContainText("EPIC RARITY BOOST");
  await page.getByRole("button", { name: "Close", exact: true }).click();

  // Dismiss the card drop pack triggered by passing Teach Back
  await page.getByRole("button", { name: "Later", exact: true }).click();

  // 4) Mayura real-time Squad nudge translation
  await page.getByRole("tab", { name: /Squad/ }).click();
  await page.getByTestId("coop-create-btn").click();
  await page.getByTestId("coop-translate-toggle").click();
  await expect(page.getByTestId("coop-nudge-feed")).toContainText("mayura:v1");
});
