import { test, expect } from "@playwright/test";
import { GOLD_CLIENT } from "./helpers/credentials";
import { loginViaUi, logoutViaUi } from "./helpers/uiHelpers";

// Uses the real, persistent test_client@comartarek.com fixture (Gold tier,
// seeded plan's Breakfast meal is exactly one item: 150g White Rice <->
// Potato/Sweet Potato alternatives — see CLAUDE.md §8). Swaps to Potato then
// back to White Rice so the plan is left exactly as documented, regardless
// of pass/fail.
test("Gold client can swap a nutrition item to an approved alternative and the UI updates live", async ({ page }) => {
  await loginViaUi(page, GOLD_CLIENT.email, GOLD_CLIENT.password);
  await page.goto("/my-plan");

  await expect(page.getByText("White Rice")).toBeVisible();
  await expect(page.getByText("195 kcal")).toBeVisible();

  try {
    await page.getByRole("button", { name: "Swap" }).click();
    await page.getByRole("button", { name: "Potato", exact: true }).click();
    // The swap panel auto-closes only once the API call actually succeeds
    // (my-plan/page.tsx's handleSwap resets openSwapFor(null) on success) —
    // waiting for the toggle button to read "Swap" again is a real signal
    // the request finished, instead of racing the in-flight PATCH.
    await expect(page.getByRole("button", { name: "Swap", exact: true })).toBeVisible();

    await expect(page.getByText("Swapped from White Rice")).toBeVisible();
    await expect(page.getByText("130.5 kcal")).toBeVisible();
  } finally {
    await page.getByRole("button", { name: "Swap", exact: true }).click();
    await page.getByRole("button", { name: "White Rice", exact: true }).click();
    await expect(page.getByRole("button", { name: "Swap", exact: true })).toBeVisible();

    await expect(page.getByText("195 kcal")).toBeVisible();
    await expect(page.getByText("Swapped from")).toHaveCount(0);
  }

  await logoutViaUi(page);
});
