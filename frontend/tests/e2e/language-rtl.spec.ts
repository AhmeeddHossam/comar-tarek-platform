import { test, expect } from "@playwright/test";
import { ADMIN } from "./helpers/credentials";
import { loginViaUi, logoutViaUi } from "./helpers/uiHelpers";

test.describe("Language toggle + RTL mirroring", () => {
  test("toggling to Arabic sets dir=rtl/lang=ar and mirrors nav link order", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "AR", exact: true }).click();
    await expect(page).toHaveURL(/\/ar$/);
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");

    const xs = await page.locator("nav a").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().x));
    // Under RTL a plain (non-reversed) flex row still lays out first-to-last
    // left-to-right in the DOM but the whole row flips visually — the first
    // nav link ends up furthest right (largest x), not furthest left.
    expect(xs[0]).toBeGreaterThan(xs[xs.length - 1]);
  });

  test("admin sidebar sits flush against the right edge with border-left (border-e) under RTL", async ({ page }) => {
    await loginViaUi(page, ADMIN.email, ADMIN.password, "/ar");
    await page.goto("/ar/admin");

    const aside = page.locator("aside");
    const box = (await aside.boundingBox())!;
    const viewport = page.viewportSize()!;
    expect(Math.round(box.x + box.width)).toBeCloseTo(viewport.width, -1);

    const borders = await aside.evaluate((el) => {
      const cs = getComputedStyle(el);
      return { left: cs.borderLeftWidth, right: cs.borderRightWidth };
    });
    expect(borders.left).not.toBe("0px");
    expect(borders.right).toBe("0px");

    await logoutViaUi(page);
  });

  test("DirectionalArrow glyphs are genuinely mirrored (computed scale, not just visual)", async ({ page }) => {
    await loginViaUi(page, ADMIN.email, ADMIN.password, "/ar");
    await page.goto("/ar/admin/nutrition-plans");
    await page.getByRole("link", { name: "عرض" }).first().click();
    await expect(page).toHaveURL(/\/ar\/admin\/nutrition-plans\/.+/);

    const backLink = page.getByRole("link", { name: /الرجوع/ });
    const scale = await backLink.locator("text=←").evaluate((el) => getComputedStyle(el).scale);
    expect(scale).toBe("-1 1");

    await logoutViaUi(page);
  });

  test("language toggle round-trips from a deeply nested route without resetting to home", async ({ page }) => {
    await loginViaUi(page, ADMIN.email, ADMIN.password, "/ar");
    await page.goto("/ar/admin/nutrition-plans");
    await page.getByRole("link", { name: "عرض" }).first().click();
    const arUrl = page.url();
    const planPath = new URL(arUrl).pathname.replace(/^\/ar/, "");

    await page.getByRole("button", { name: "EN", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${planPath.replace(/[/]/g, "\\/")}$`));

    await logoutViaUi(page);
  });
});
