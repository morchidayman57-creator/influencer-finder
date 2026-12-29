import { expect, login, PASSWORD, test } from "./helpers";

test("filters combine, live in the address and can be reset", async ({ page }) => {
  await page.goto("/explore");
  const count = page.getByRole("status").filter({ hasText: "creator" });
  await expect(count).toHaveText(/^\d{2,} creators/); // other tests add creators meanwhile, so no exact number
  await page.getByRole("combobox", { name: "Platform" }).selectOption("youtube");
  await expect(page).toHaveURL(/platform=youtube/);
  await page.getByLabel("Category").selectOption("gaming");
  await expect(page).toHaveURL(/category=gaming/);
  await expect(count).toHaveText(/^\d creators?\b/);
  await page.getByLabel("Country").selectOption("JP");
  await expect(page.getByRole("link", { name: "Jun Takeda" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Platform" })).toHaveValue("youtube");
  await page.getByLabel("Country").selectOption("PL");
  await expect(page.getByText("No creator matches all of these")).toBeVisible();
  await page.getByRole("button", { name: "Reset filters" }).first().click();
  await expect(page).toHaveURL(/\/explore$/);
  await expect(count).toHaveText(/^\d{2,} creators/);
  await expect(page.getByLabel("Min. budget")).toBeDisabled();
});

test("the sentence on the home page starts a real search", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Gaming" }).click();
  await page.getByRole("combobox", { name: "Platform" }).selectOption("youtube");
  await page.getByRole("button", { name: "Explore creators" }).click();
  await expect(page).toHaveURL(/\/explore\?.*category=gaming/);
  await expect(page.getByRole("combobox", { name: "Platform" })).toHaveValue("youtube");
});

test("paid plans are never granted without a payment", async ({ page, account }) => {
  test.skip(Boolean(process.env.STRIPE_SECRET_KEY), "checks the site before Stripe is configured");
  const brand = await account("brand");
  await login(page, brand.email);
  await page.goto("/pricing");
  await expect(page.getByText("Online payment is not switched on")).toBeVisible();
  await page.goto("/dashboard/brand/settings?checkout=success");
  await expect(page.getByRole("heading", { name: "Free", exact: true }).or(page.getByText("Free", { exact: true })).first()).toBeVisible();
  await page.goto("/dashboard/brand/campaigns/new");
  await expect(page.getByRole("button", { name: "Create campaign" })).toHaveCount(0);
});

test("a Business brand runs a campaign with a favorite creator", async ({ page, account }) => {
  const [brand, creator] = [await account("brand", { plan: "business" }), await account("creator")];
  await login(page, brand.email);
  await page.goto(`/creators/${creator.username}`);
  await page.getByRole("button", { name: /to favorites/ }).click();
  await expect(page.getByRole("button", { name: /from favorites/ })).toBeVisible();
  await page.goto("/dashboard/brand/campaigns/new");
  await page.getByLabel("Name", { exact: true }).fill("Autumn walks");
  await page.getByLabel("Total budget").fill("3000");
  await page.getByRole("button", { name: "Create campaign" }).click();
  await expect(page.getByRole("heading", { name: "Autumn walks" })).toBeVisible();
  await page.getByLabel("Add from favorites").selectOption({ label: `Creator ${creator.username}` });
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("link", { name: "Propose" }).click();
  await expect(page.getByLabel("Part of campaign")).toHaveValue(/.{36}/);
});

test("an administrator reviews a report and suspends the account", async ({ page, account, browser }) => {
  const [staff, creator, brand] = [await account("brand", { staff: true }), await account("creator"), await account("brand")];
  const reporter = await (await browser.newContext()).newPage();
  await login(reporter, brand.email);
  await reporter.goto(`/creators/${creator.username}`);
  await reporter.getByRole("button", { name: "Report" }).click();
  await reporter.getByLabel("Reason").selectOption("fraud");
  await reporter.getByRole("button", { name: "Send report" }).click();
  await expect(reporter.getByText("Report sent")).toBeVisible();

  await login(page, staff.email, PASSWORD, staff.secret);
  await page.goto("/admin/reports");
  await expect(page.getByText(`@${creator.username}`).first()).toBeVisible();
  await page.goto(`/admin/users?q=${creator.username}`);
  await page.getByRole("button", { name: "Suspend" }).click();
  await page.getByRole("dialog").getByLabel("Reason").fill("Fake follower numbers");
  await page.getByRole("dialog").getByRole("button", { name: "Suspend" }).click();
  await expect(page.getByRole("button", { name: "Reinstate" })).toBeVisible();
  expect((await reporter.goto(`/creators/${creator.username}`))!.status()).toBe(404);
  await page.goto("/admin/audit");
  await expect(page.getByText("Fake follower numbers").first()).toBeVisible();
});

test("the contact form reaches the support inbox", async ({ page, account }) => {
  const staff = await account("brand", { staff: true });
  const subject = `Question ${staff.username}`;
  await page.goto("/contact");
  await page.getByLabel("Name").fill("Visitor");
  await page.getByLabel("Email").fill("visitor@e2e.invalid");
  await page.getByLabel("Message").fill(`${subject}: how do invoices work?`);
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Message sent")).toBeVisible();
  await login(page, staff.email, PASSWORD, staff.secret);
  await page.goto("/admin/support");
  await expect(page.getByText(subject)).toBeVisible();
});
