import { test, expect } from "@playwright/test";
import { ADMIN, API_BASE } from "./helpers/credentials";
import { signIn, deactivateUser } from "./helpers/apiHelpers";
import { loginViaUi, logoutViaUi } from "./helpers/uiHelpers";

// The create-user form must produce a REAL, working account — proven by
// chaining into an actual login as the new user in the same run, not just
// checking the form submitted. See CLAUDE.md §4/§14: this is the only
// account-creation path in the whole app (no public signup).
test("admin create-user form creates a working account that can log in", async ({ page }) => {
  const email = `qa.e2e.created.${Date.now()}@comartarek.com`;
  const password = "E2ECreated_Qa!2026";

  try {
    await loginViaUi(page, ADMIN.email, ADMIN.password);
    await page.goto("/admin/users");

    // The tier <select>'s value is only populated once the tiers fetch
    // resolves (a moment after mount) — wait for it, otherwise submitting
    // immediately races the fetch and posts tierId: "" (real 400 VALIDATION_ERROR).
    await expect(page.locator("select")).not.toHaveValue("");

    await page.getByPlaceholder(/name/i).fill("QA E2E Created Client");
    await page.getByPlaceholder(/email/i).fill(email);
    await page.getByPlaceholder(/password/i).fill(password);
    await page.getByRole("button", { name: "Create Client" }).click();

    await expect(page.getByText(email)).toBeVisible();
    await logoutViaUi(page);

    await loginViaUi(page, email, password);
    await expect(page.getByRole("link", { name: "Open My Plan" })).toBeVisible();
    await logoutViaUi(page);
  } finally {
    const adminToken = await signIn(ADMIN.email, ADMIN.password);
    const res = await fetch(`${API_BASE}/api/admin/users`, { headers: { Authorization: `Bearer ${adminToken}` } });
    const users = await res.json();
    const userId = users.find((u: { email: string }) => u.email === email)?.id;
    if (userId) await deactivateUser(adminToken, userId);
  }
});
