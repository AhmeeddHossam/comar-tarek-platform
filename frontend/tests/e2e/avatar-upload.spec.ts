import path from "path";
import { test, expect } from "@playwright/test";
import { GOLD_CLIENT, API_BASE } from "./helpers/credentials";
import { signIn } from "./helpers/apiHelpers";
import { loginViaUi, logoutViaUi } from "./helpers/uiHelpers";

// Confirms the `me:updated` cross-component refresh pattern (CLAUDE.md §18,
// Feature 4): uploading an avatar updates the header AND the profile page's
// own circle without a reload. Clears the avatar back to null afterward so
// test_client@comartarek.com's documented "no avatar" seed state is restored.
test("avatar upload updates the header and profile page live, without a reload", async ({ page }) => {
  await loginViaUi(page, GOLD_CLIENT.email, GOLD_CLIENT.password);
  await page.goto("/profile");

  const fileChooserPromise = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Change avatar" }).click();
  const fileChooser = await fileChooserPromise;
  await fileChooser.setFiles(path.join(__dirname, "fixtures", "test-avatar.png"));

  await page.getByRole("button", { name: "Use Photo" }).click();

  await expect(page.getByRole("button", { name: "Open user menu" }).locator("img")).toBeVisible();
  await expect(page.getByRole("button", { name: "Change avatar" }).locator("img")).toBeVisible();

  await logoutViaUi(page);

  // Restore seed state — clear the avatar back to null via the real API
  // (documented convention: test_client@comartarek.com has no avatar by default).
  const token = await signIn(GOLD_CLIENT.email, GOLD_CLIENT.password);
  await fetch(`${API_BASE}/api/client/me`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ avatarUrl: null }),
  });
});
