import { Page, expect } from "@playwright/test";

export async function loginViaUi(page: Page, email: string, password: string, localePrefix = "") {
  await page.goto(`${localePrefix}/login`);
  // Field labels are translated (Arabic under /ar), but placeholders are
  // untranslated example text ("you@example.com" / "••••••••") — locale-invariant.
  await page.getByPlaceholder("you@example.com").fill(email);
  await page.getByPlaceholder("••••••••").fill(password);
  await page.getByRole("button", { name: /log in|تسجيل الدخول/i }).click();
  await expect(page).toHaveURL(new RegExp(`${localePrefix}/home$`));
}

export async function logoutViaUi(page: Page) {
  await page.getByRole("button", { name: /open user menu|فتح قائمة المستخدم/i }).click();
  await page.getByRole("button", { name: /log out|تسجيل الخروج/i }).click();
  await expect(page).toHaveURL(/\/login$/);
}
