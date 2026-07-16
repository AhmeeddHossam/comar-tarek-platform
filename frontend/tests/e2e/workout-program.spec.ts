import { test, expect } from "@playwright/test";
import { ADMIN } from "./helpers/credentials";
import { signIn, getGoldTierId, getSilverTierId, createThrowawayClient, deactivateUser } from "./helpers/apiHelpers";
import { loginViaUi, logoutViaUi } from "./helpers/uiHelpers";

// Gold-tier-only feature (CLAUDE.md §15/§16) — schema + RLS already existed,
// this drives the actual admin-builds / client-logs flow through the real
// UI. Uses throwaway clients (not the persistent test_client@comartarek.com
// fixture) since creating a program deactivates any other active program for
// that client — a throwaway avoids touching data other specs/manual QA rely on.
test.describe("Workout Tracking (Gold tier only)", () => {
  test("admin builds a workout program for a Gold client and the client can view + log it; Silver sees no section", async ({
    page,
  }) => {
    const adminToken = await signIn(ADMIN.email, ADMIN.password);
    const goldTierId = await getGoldTierId(adminToken);
    const silverTierId = await getSilverTierId(adminToken);

    const goldEmail = `qa.e2e.workout.gold.${Date.now()}@comartarek.com`;
    const silverEmail = `qa.e2e.workout.silver.${Date.now()}@comartarek.com`;
    const password = "E2EWorkout_Qa!2026";

    const goldUserId = await createThrowawayClient(adminToken, {
      email: goldEmail,
      password,
      name: "QA E2E Workout Gold",
      tierId: goldTierId,
    });
    const silverUserId = await createThrowawayClient(adminToken, {
      email: silverEmail,
      password,
      name: "QA E2E Workout Silver",
      tierId: silverTierId,
    });

    const programTitle = `E2E QA Workout Program ${Date.now()}`;
    const dayLabel = "E2E Day 1";
    const exerciseName = "E2E Bench Press";

    try {
      await loginViaUi(page, ADMIN.email, ADMIN.password);
      await page.goto("/admin/programs/new");

      // The client/title grid renders before the weeks section, so the
      // first native <select> on this page is always the client picker
      // (the per-exercise video <select> comes later in DOM order).
      await page.locator("select").first().selectOption({ label: "QA E2E Workout Gold" });
      await page.getByPlaceholder("e.g. 8-Week Strength Block").fill(programTitle);
      await page.getByPlaceholder("Day label (e.g. Push Day)").fill(dayLabel);
      await page.getByPlaceholder("Exercise name").fill(exerciseName);
      await page.getByPlaceholder("Sets").fill("3");
      await page.getByPlaceholder("Reps (e.g. 8-10)").fill("8-10");
      await page.getByPlaceholder("Target kg").fill("40");

      await page.getByRole("button", { name: "Create Program" }).click();
      await page.waitForURL(/\/admin\/programs\/[0-9a-f-]+$/);

      await expect(page.getByRole("heading", { name: programTitle })).toBeVisible();
      await expect(page.getByText(exerciseName)).toBeVisible();
      await logoutViaUi(page);

      await loginViaUi(page, goldEmail, password);
      await page.goto("/my-plan");

      await expect(page.getByRole("heading", { name: programTitle })).toBeVisible();
      await expect(page.getByText(dayLabel)).toBeVisible();
      // The exercise name also appears a second time inside the (visually
      // collapsed but DOM-present) log panel below — `.first()` targets the
      // exercise row itself, which is the one actually visible right now.
      await expect(page.getByText(exerciseName).first()).toBeVisible();
      await expect(page.getByText("Not logged yet")).toBeVisible();

      await page.getByRole("button", { name: "Log Workout" }).click();
      // Inputs are pre-filled from the exercise's own sets/reps/target
      // weight — submitting as-is is a valid, real log.
      await page.getByRole("button", { name: "Save Log" }).click();
      await expect(page.getByText("Logged ✓")).toBeVisible();
      await logoutViaUi(page);

      await loginViaUi(page, silverEmail, password);
      await page.goto("/my-plan");
      await expect(page.getByText("Workout Program")).toHaveCount(0);
      await logoutViaUi(page);
    } finally {
      await deactivateUser(adminToken, goldUserId);
      await deactivateUser(adminToken, silverUserId);
    }
  });
});
