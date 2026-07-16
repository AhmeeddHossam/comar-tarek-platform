import { test, expect } from "@playwright/test";
import { ADMIN, GOLD_CLIENT } from "./helpers/credentials";
import { signIn, getSilverTierId, createThrowawayClient, deactivateUser } from "./helpers/apiHelpers";
import { loginViaUi, logoutViaUi } from "./helpers/uiHelpers";

// All three roles land on the SHARED /home landing page first (role-adaptive
// content, tier badge for clients) rather than straight into a role-specific
// dashboard — see CLAUDE.md §5 "Decisions Made".

test.describe("Role-adaptive /home landing", () => {
  test("admin lands on /home with Dashboard + Profile action cards", async ({ page }) => {
    await loginViaUi(page, ADMIN.email, ADMIN.password);
    await expect(page.getByRole("heading", { name: /^Hey .+/ })).toBeVisible();
    await expect(page.getByRole("link", { name: "Open Dashboard" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Open Profile" })).toBeVisible();
    await logoutViaUi(page);
  });

  test("Gold client lands on /home with My Plan + Profile action cards and a Gold tier badge", async ({ page }) => {
    await loginViaUi(page, GOLD_CLIENT.email, GOLD_CLIENT.password);
    await expect(page.getByText("Gold", { exact: true }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Open My Plan" })).toBeVisible();
    await logoutViaUi(page);
  });

  test("Silver client's /my-plan shows Training Videos but the Nutrition section is cleanly absent", async ({ page }) => {
    const adminToken = await signIn(ADMIN.email, ADMIN.password);
    const tierId = await getSilverTierId(adminToken);
    const email = `qa.e2e.silver.${Date.now()}@comartarek.com`;
    const password = "E2ESilver_Qa!2026";
    const userId = await createThrowawayClient(adminToken, { email, password, name: "QA E2E Silver", tierId });

    try {
      await loginViaUi(page, email, password);
      await page.goto("/my-plan");
      await expect(page.getByRole("heading", { name: "Training Videos" })).toBeVisible();
      // "Nutrition Plan" is the section's Eyebrow label (a paragraph, not a
      // heading) — asserting its absence entirely (not just the heading) is
      // what actually proves the section never renders for a Silver client.
      await expect(page.getByText("Nutrition Plan", { exact: true })).toHaveCount(0);
      await logoutViaUi(page);
    } finally {
      await deactivateUser(adminToken, userId);
    }
  });
});
