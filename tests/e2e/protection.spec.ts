import { totp } from "../totp";
import { admin, emailedLink, expect, login, PASSWORD, test, uid } from "./helpers";

test("choosing a password shows what is missing, and the server refuses what is easy to guess", async ({ page }) => {
  await page.goto("/register");
  const password = page.getByLabel("Password");
  const done = page.locator('[id$="-rules"] li').filter({ hasText: "(done)" });
  await page.getByLabel("First name").fill("Marguerite");
  await password.fill("short");
  await expect(done).toHaveCount(0);
  await password.fill("Marguerite-2026!");
  await expect(done).toHaveCount(4); // everything but "easy to guess"
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show what is typed" }).click();
  await expect(password).toHaveAttribute("type", "text");

  await page.getByLabel("Last name").fill("Tester");
  await page.getByLabel("Email").fill(`weak-${uid()}@e2e.invalid`);
  await page.getByLabel("Country").selectOption("FR");
  await page.getByLabel("Date of birth").fill("1992-04-05");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Too easy to guess.")).toBeVisible();
  await password.fill(PASSWORD);
  await expect(done).toHaveCount(5);
});

test("a confirmation link opened elsewhere asks for the password", async ({ page, browser }) => {
  const email = `else-${uid()}@e2e.invalid`;
  await page.goto("/register");
  await page.getByLabel("First name").fill("Ines");
  await page.getByLabel("Last name").fill("Elsewhere");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByLabel("Country").selectOption("FR");
  await page.getByLabel("Date of birth").fill("1992-04-05");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible();
  const other = await (await browser.newContext()).newPage();
  await other.goto((await emailedLink(email)).link);
  await expect(other.getByText("your address is confirmed.")).toBeVisible();
  await other.goto("/dashboard");
  await expect(other).toHaveURL(/\/login/);
  await login(other, email);
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  await admin.auth.admin.deleteUser(data.users.find((u) => u.email === email)!.id);
});

test("two-step verification protects an account, and a recovery code opens it once", async ({ page, account }) => {
  test.setTimeout(90_000);
  const brand = await account("brand");
  await login(page, brand.email);
  await page.goto("/dashboard/brand/settings");
  await page.getByRole("button", { name: "Turn on", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Current password").fill("Wrong-password-91");
  await page.getByRole("dialog").getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("dialog").getByText("That is not your current password.")).toBeVisible();
  await page.getByRole("dialog").getByLabel("Current password").fill(PASSWORD);
  await page.getByRole("dialog").getByRole("button", { name: "Continue" }).click();
  const qr = page.getByRole("img", { name: /QR code/ });
  await expect.poll(() => qr.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  const secret = (await page.locator("code").innerText()).replace(/\s/g, "");
  await page.getByLabel("6-digit code").fill(totp(secret));
  await page.getByRole("button", { name: "Turn on", exact: true }).click();
  const list = page.getByRole("list", { name: "Your recovery codes" }).getByRole("listitem");
  await expect(list).toHaveCount(8);
  const codes = await list.allInnerTexts();
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download", exact: true }).click()]);
  expect((await (await file.createReadStream()).toArray()).join("")).toContain(codes[7]);
  await page.getByRole("button", { name: "I saved them" }).click();
  await expect(page.getByText("Every login needs a code")).toBeVisible();
  await page.getByRole("button", { name: "Log out", exact: true }).first().click();
  await expect(page).not.toHaveURL(/dashboard/);

  await page.goto("/login?next=/dashboard/brand/favorites");
  await page.getByLabel("Email").fill(brand.email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { name: "Enter your code" })).toBeVisible();
  for (const path of ["/dashboard/brand/messages", "/dashboard"]) { await page.goto(path); await expect(page).toHaveURL(/\/two-factor/); }
  for (const path of ["/api/account/live-token", "/api/account/export"]) expect((await page.request.get(path)).status()).toBe(401);
  await page.goto("/two-factor?next=/dashboard/brand/favorites");
  await page.getByLabel("6-digit code").fill("000000");
  await page.getByRole("button", { name: "Finish logging in" }).click();
  await expect(page.getByText("This code is not right")).toBeVisible();
  await page.getByLabel("6-digit code").fill(totp(secret));
  await page.getByRole("button", { name: "Finish logging in" }).click();
  await expect(page).toHaveURL(/\/dashboard\/brand\/favorites$/);

  await page.context().clearCookies();
  const enter = async (code: string) => {
    await page.getByRole("link", { name: "I lost my phone" }).click();
    await page.getByLabel("Recovery code").fill(code.toLowerCase());
    await page.getByRole("button", { name: "Use this code" }).click();
  };
  await page.goto("/login");
  await page.getByLabel("Email").fill(brand.email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await enter("AAAA-BBBB-CCCC-DDDD");
  await expect(page.getByText("This code is not right")).toBeVisible();
  await page.getByLabel("Recovery code").fill(codes[0]!.toLowerCase());
  await page.getByRole("button", { name: "Use this code" }).click();
  await expect(page).toHaveURL(/\/dashboard\/brand\/settings/);
  await expect(page.getByText("You are in, and two-step verification is off.")).toBeVisible();
  await page.goto("/dashboard/notifications");
  await expect(page.getByText("Two-step verification was turned off.").first()).toBeVisible();
});

test("the administration waits for two-step verification", async ({ page, account }) => {
  const brand = await account("brand");
  await admin.from("admin_users").insert({ user_id: brand.id });
  await login(page, brand.email);
  await page.goto("/admin/users");
  await expect(page).toHaveURL(/\/settings\?protect=admin/);
  await expect(page.getByText("so it needs two-step verification")).toBeVisible();
  await page.getByRole("button", { name: "Turn on", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Current password").fill(PASSWORD);
  await page.getByRole("dialog").getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("6-digit code").fill(totp((await page.locator("code").innerText()).replace(/\s/g, "")));
  await page.getByRole("button", { name: "Turn on", exact: true }).click();
  await page.getByRole("button", { name: "I saved them" }).click();
  await page.getByRole("link", { name: "Open the administration" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("another device can be logged out, and a new one is announced", async ({ page, account, browser }) => {
  const brand = await account("brand");
  await login(page, brand.email);
  const phone = await (await browser.newContext({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1" })).newPage();
  await login(phone, brand.email);
  await page.goto("/dashboard/notifications");
  await expect(page.getByText("New login to your account: Safari, iPhone.")).toBeVisible();
  await page.goto("/dashboard/brand/settings");
  const row = page.getByRole("listitem").filter({ hasText: "Safari, iPhone" });
  await row.getByRole("button", { name: "Log out" }).click();
  await expect(row).toHaveCount(0);
  await expect(page.getByText("This device")).toBeVisible();
  await phone.goto("/dashboard/brand/favorites");
  await expect(phone).toHaveURL(/\/login/);
});

test("a computer left logged in does not allow a new password", async ({ page, account }) => {
  const brand = await account("brand");
  await login(page, brand.email);
  await page.goto("/reset-password");
  await page.getByLabel("New password", { exact: true }).fill("Another-kettle-84");
  await page.getByLabel("Repeat the new password").fill("Another-kettle-84");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /link/i })).toBeVisible();
  await page.goto("/dashboard/brand/settings");
  const box = page.locator("section").filter({ has: page.getByLabel("New password", { exact: true }) });
  await box.getByLabel("Current password").fill(PASSWORD);
  await box.getByLabel("New password", { exact: true }).fill("Another-kettle-84");
  await box.getByRole("button", { name: /password/i }).last().click();
  await expect.poll(async () => (await admin.from("notifications").select("type").eq("user_id", brand.id)).data?.map((n) => n.type)).toContain("security_password");
  await page.context().clearCookies();
  await login(page, brand.email, "Another-kettle-84");
});

test("scripts cannot read the session, and injected ones do not run", async ({ page, account, problems }) => {
  const brand = await account("brand");
  await login(page, brand.email);
  const cookies = await page.context().cookies();
  const session = cookies.filter((c) => c.name.startsWith("sb-"));
  expect(session.length).toBeGreaterThan(0);
  expect(session.every((c) => c.httpOnly)).toBe(true);
  expect(await page.evaluate(() => document.cookie)).not.toContain("sb-");
  const read = async () => (await page.goto("/dashboard/brand"))!.headers()["content-security-policy"]!.match(/'nonce-([^']+)'/)![1];
  expect(await read()).not.toBe(await read());
  await page.evaluate(() => { const box = document.createElement("div"); box.innerHTML = '<img src="/missing.png" onerror="window.hacked = true">'; document.body.append(box); });
  await expect.poll(() => problems.length).toBeGreaterThan(0);
  expect(await page.evaluate(() => "hacked" in window)).toBe(false);
  expect(problems.every((p) => /Content Security Policy/.test(p))).toBe(true);
  problems.length = 0;
});
