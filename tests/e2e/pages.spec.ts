import { expect, test } from "./helpers";

const PAGES = ["/", "/explore", "/creators/demo.maya", "/pricing", "/how-it-works", "/about", "/contact", "/privacy", "/terms", "/login", "/register", "/forgot-password"];
for (const locale of ["en", "fr"]) {
  test(`public pages load cleanly in ${locale}`, async ({ page }) => {
    for (const path of PAGES) {
      const response = await page.goto(locale === "fr" ? `/fr${path === "/" ? "" : path}` : path);
      expect(response!.status(), path).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.getByRole("heading", { level: 1 }), path).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${path} scrolls sideways`).toBeLessThanOrEqual(0);
    }
  });
}

test("unknown pages and creators answer 404", async ({ page }) => {
  for (const path of ["/nothing-here", "/creators/nobody.at.all"]) expect((await page.goto(path))!.status()).toBe(404);
});

test("dashboards load cleanly for every role", async ({ page, account }) => {
  const { login, PASSWORD } = await import("./helpers");
  const creator = await account("creator", { plan: "pro" }), brand = await account("brand", { plan: "business", staff: true });
  const visit = async (paths: string[]) => {
    for (const path of paths) {
      expect((await page.goto(path))!.status(), path).toBe(200);
      await expect(page.getByRole("heading", { level: 1 }), path).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${path} scrolls sideways`).toBeLessThanOrEqual(0);
    }
  };
  await login(page, creator.email);
  await visit(["", "/profile", "/social-accounts", "/messages", "/collaborations", "/settings"].map((p) => `/dashboard/creator${p}`));
  await visit(["/dashboard/notifications", "/fr/dashboard/creator"]);
  await page.context().clearCookies();
  await login(page, brand.email, PASSWORD, brand.secret);
  await visit(["", "/profile", "/favorites", "/messages", "/campaigns", "/campaigns/new", "/collaborations", "/collaborations/new", "/settings"].map((p) => `/dashboard/brand${p}`));
  await visit(["", "/users", "/moderation", "/reports", "/subscriptions", "/support", "/audit"].map((p) => `/admin${p}`));
});
