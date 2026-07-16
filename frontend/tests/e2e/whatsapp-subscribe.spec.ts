import { test, expect } from "@playwright/test";

// Anonymous visitor flow — no login needed. Confirms the pre-filled WhatsApp
// message (incl. the null-price "Contact for pricing" fallback) in both
// locales, per CLAUDE.md's Phase 2 Feature 2.
test.describe("WhatsApp subscribe button", () => {
  test("English: pre-filled message includes the tier name and price fallback", async ({ page }) => {
    await page.goto("/#tiers");
    const href = await page.getByRole("link", { name: "Subscribe" }).first().getAttribute("href");
    expect(href).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);
    const decoded = decodeURIComponent(href!.split("text=")[1]);
    expect(decoded).toContain("Silver");
    expect(decoded).toContain("Contact for pricing");
  });

  test("Arabic: pre-filled message is genuinely translated, not just the page chrome", async ({ page }) => {
    await page.goto("/ar/#tiers");
    const link = page.getByRole("link", { name: "اشترك" }).first();
    const href = await link.getAttribute("href");
    expect(href).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);
    const decoded = decodeURIComponent(href!.split("text=")[1]);
    expect(decoded).toContain("الفضية"); // Silver, in Arabic
    expect(decoded).toContain("تواصل معنا للسعر"); // "Contact us for pricing"
  });
});
