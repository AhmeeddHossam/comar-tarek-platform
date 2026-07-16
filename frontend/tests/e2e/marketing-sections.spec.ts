import { test, expect } from "@playwright/test";

// Purely additive marketing sections (CLAUDE.md §15/§18) — no auth, no
// backend mutation, safe to run fully in parallel with the other spec files.
test.describe("Marketing site — new sections", () => {
  test("homepage renders HowItWorks, Testimonials, Tiers, TierComparison, FAQ in order", async ({ page }) => {
    await page.goto("/");

    const headings = await page.locator("h2").allTextContents();
    const indexOf = (needle: string) => headings.findIndex((h) => h.includes(needle));

    const howItWorks = indexOf("How It Works");
    const testimonials = indexOf("Real Clients, Real Results");
    const tiers = indexOf("Start Your Program");
    const tierComparison = indexOf("Compare Tiers");
    const faq = indexOf("Frequently Asked Questions");

    expect(howItWorks).toBeGreaterThanOrEqual(0);
    expect(testimonials).toBeGreaterThan(howItWorks);
    expect(tiers).toBeGreaterThan(testimonials);
    expect(tierComparison).toBeGreaterThan(tiers);
    expect(faq).toBeGreaterThan(tierComparison);
  });

  test("tier comparison table reflects real Gold-only gating for the workout program row", async ({ page }) => {
    await page.goto("/");

    const row = page.locator("table tr", { hasText: "Workout program" });
    await expect(row).toBeVisible();
    // Silver column (2nd td): a dash, not a checkmark.
    await expect(row.locator("td").nth(1)).toContainText("—");
    // Gold column (3rd td): a checkmark.
    await expect(row.locator("td").nth(2).locator('[aria-label="yes"]')).toBeVisible();
  });

  test("FAQ accordion items expand independently (not a single-open accordion)", async ({ page }) => {
    await page.goto("/");

    const firstQuestion = page.getByRole("button", { name: "How does billing work?" });
    const secondQuestion = page.getByRole("button", { name: "Why WhatsApp instead of a signup form?" });

    await firstQuestion.click();
    await expect(page.getByText("There's no self-checkout")).toBeVisible();

    await secondQuestion.click();
    await expect(page.getByText("Every client is set up personally")).toBeVisible();
    // First answer stays open after opening the second.
    await expect(page.getByText("There's no self-checkout")).toBeVisible();
  });

  test("Arabic homepage shows real translated copy for the new sections", async ({ page }) => {
    await page.goto("/ar");

    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.getByText("إزاي بيشتغل")).toBeVisible(); // howItWorks.heading
    await expect(page.getByText("قارن بين الباقات")).toBeVisible(); // tierComparison.heading
    await expect(page.getByText("الأسئلة الشائعة")).toBeVisible(); // faq.heading
  });
});
