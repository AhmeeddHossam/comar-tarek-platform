import { Page, test, expect } from "@playwright/test";
import { ADMIN } from "./helpers/credentials";
import { signIn, getGoldTierId, getSilverTierId, createThrowawayClient, deactivateUser } from "./helpers/apiHelpers";
import { loginViaUi, logoutViaUi } from "./helpers/uiHelpers";

// Progress tracking is deliberately NOT tier-gated (CLAUDE.md §15/§16) —
// every client benefits regardless of tier. Uses throwaway clients (not the
// persistent test_client@comartarek.com fixture) so these log/delete cycles
// never risk leaving stray rows on a fixture other specs/manual QA rely on.
async function deleteAllProgressLogs(page: Page) {
  const deleteButton = page.getByRole("button", { name: "Delete" });
  let count = await deleteButton.count();
  while (count > 0) {
    await deleteButton.first().click();
    await expect(deleteButton).toHaveCount(count - 1);
    count -= 1;
  }
}

test.describe("Progress Tracking (not tier-gated)", () => {
  test("Silver client can log a weight-only entry, proving the feature is not tier-gated", async ({ page }) => {
    const adminToken = await signIn(ADMIN.email, ADMIN.password);
    const tierId = await getSilverTierId(adminToken);
    const email = `qa.e2e.progress.silver.${Date.now()}@comartarek.com`;
    const password = "E2EProgress_Qa!2026";
    const userId = await createThrowawayClient(adminToken, { email, password, name: "QA E2E Progress Silver", tierId });

    try {
      await loginViaUi(page, email, password);
      await page.goto("/progress");

      await page.getByPlaceholder("e.g. 78.5").fill("65.5");
      await page.getByRole("button", { name: "Save Log" }).click();
      await expect(page.getByText("65.5 kg")).toBeVisible();

      await deleteAllProgressLogs(page);
      await logoutViaUi(page);
    } finally {
      await deactivateUser(adminToken, userId);
    }
  });

  test("Gold client logs two weigh-ins, sees the Weight Trend chart, then deletes both", async ({ page }) => {
    const adminToken = await signIn(ADMIN.email, ADMIN.password);
    const tierId = await getGoldTierId(adminToken);
    const email = `qa.e2e.progress.gold.${Date.now()}@comartarek.com`;
    const password = "E2EProgress_Qa!2026";
    const userId = await createThrowawayClient(adminToken, { email, password, name: "QA E2E Progress Gold", tierId });

    try {
      await loginViaUi(page, email, password);
      await page.goto("/progress");

      async function logWeight(weight: string) {
        await page.getByPlaceholder("e.g. 78.5").fill(weight);
        await page.getByRole("button", { name: "Save Log" }).click();
        await expect(page.getByText(`${weight} kg`, { exact: true })).toBeVisible();
      }

      await logWeight("81");
      await logWeight("79.5");

      // Trend chart only renders once there are 2+ weight-bearing logs.
      // Scoped to <main> — Next.js's dev-tools overlay (a sibling of <main>,
      // dev-mode only) renders its own unrelated SVG icons on the page.
      await expect(page.getByRole("heading", { name: "Weight Trend" })).toBeVisible();
      await expect(page.locator("main svg circle")).toHaveCount(2);

      // Delete both, confirming the chart and history list update live
      // without a reload, ending back at the empty state. The chart section
      // only mounts once logs.length >= 2, so dropping to 1 unmounts it
      // entirely (rather than showing its own internal "not enough data"
      // message, which only applies when there are 2+ rows but fewer than 2
      // carry a weight value).
      await page.getByRole("button", { name: "Delete" }).first().click();
      await expect(page.getByRole("heading", { name: "Weight Trend" })).toHaveCount(0);

      await page.getByRole("button", { name: "Delete" }).first().click();
      await expect(page.getByText("No progress logs yet")).toBeVisible();
      await logoutViaUi(page);
    } finally {
      await deactivateUser(adminToken, userId);
    }
  });

  test("Gold client can log a measurements-only entry (no weight) via the expand panel", async ({ page }) => {
    const adminToken = await signIn(ADMIN.email, ADMIN.password);
    const tierId = await getGoldTierId(adminToken);
    const email = `qa.e2e.progress.measurements.${Date.now()}@comartarek.com`;
    const password = "E2EProgress_Qa!2026";
    const userId = await createThrowawayClient(adminToken, {
      email,
      password,
      name: "QA E2E Progress Measurements",
      tierId,
    });

    try {
      await loginViaUi(page, email, password);
      await page.goto("/progress");

      await page.getByRole("button", { name: "+ Add Measurements" }).click();
      await page.getByPlaceholder("Waist (cm)").fill("85");
      await page.getByRole("button", { name: "Save Log" }).click();

      await expect(page.getByText("waist: 85cm")).toBeVisible();

      await deleteAllProgressLogs(page);
      await logoutViaUi(page);
    } finally {
      await deactivateUser(adminToken, userId);
    }
  });
});
