import { deflateSync } from "node:zlib";
import { emailedLink, expect, login, PASSWORD, test } from "./helpers";

test("visitors are sent to login, then back to the page they wanted", async ({ page, account }) => {
  const brand = await account("brand");
  await page.goto("/dashboard/brand/favorites");
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByLabel("Email").fill(brand.email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/dashboard\/brand\/favorites$/);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Favorites" })).toBeVisible();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).not.toHaveURL(/dashboard/);
  await page.goto("/dashboard/brand");
  await expect(page).toHaveURL(/\/login/);
});

test("roles cannot open each other's areas, nor the administration", async ({ page, account }) => {
  const creator = await account("creator");
  await login(page, creator.email);
  await page.goto("/dashboard/brand/campaigns");
  await expect(page).toHaveURL(/\/dashboard\/creator/);
  for (const path of ["/admin", "/admin/users"]) {
    await page.goto(path);
    await expect(page.locator("body")).not.toContainText("Counted live");
    await expect(page.locator("body")).not.toContainText("Audit log");
  }
});

test("wrong passwords and minors are refused with a clear message", async ({ page, account }) => {
  const brand = await account("brand");
  await page.goto("/login");
  await page.getByLabel("Email").fill(brand.email);
  await page.getByLabel("Password", { exact: true }).fill("not-the-password-1");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("The email or password is wrong.")).toBeVisible();

  await page.goto("/register");
  await page.getByLabel("First name").fill("Kid");
  await page.getByLabel("Last name").fill("Young");
  await page.getByLabel("Email").fill("kid@e2e.invalid");
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByLabel("Country").selectOption("US");
  await page.getByLabel("Date of birth").fill(`${new Date().getUTCFullYear() - 15}-01-01`);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("You must be of legal age")).toBeVisible();
  await expect(page.getByLabel("First name")).toHaveValue("Kid");
});

test("a forgotten password is replaced through the emailed link, in French", async ({ page, account }) => {
  const brand = await account("brand", { locale: "fr" });
  await page.goto("/fr/forgot-password");
  await page.getByLabel("E-mail").fill(brand.email);
  await page.getByRole("button", { name: "Envoyer le lien" }).click();
  await expect(page.getByText("le lien est en route")).toBeVisible();
  const { link, subject } = await emailedLink(brand.email);
  expect(subject).toBe("Réinitialisez votre mot de passe");
  await page.goto(link);
  await expect(page).toHaveURL(/\/fr\/reset-password/);
  await page.getByLabel("Nouveau mot de passe", { exact: true }).fill("Another-kettle-84");
  await page.getByLabel("Répétez le nouveau mot de passe").fill("Another-kettle-84");
  await page.getByRole("button", { name: "Enregistrer le mot de passe" }).click();
  await page.waitForURL(/\/fr\/dashboard\//);
  await page.context().clearCookies();
  await login(page, brand.email, "Another-kettle-84");
  await page.goto(link); // a link works once
  await expect(page).toHaveURL(/login\?error=link/);
});

test("the language choice is kept", async ({ page }) => {
  await page.goto("/pricing");
  await page.getByLabel("Language").first().selectOption("fr");
  await expect(page).toHaveURL(/\/fr\/pricing/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Des offres pour marques et créateurs");
  await page.goto("/");
  await expect(page).toHaveURL(/\/fr$/);
});

/** A small valid PNG, built by hand. */
function png(size = 64): Buffer {
  const crc = (b: Buffer) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; };
  const chunk = (type: string, data: Buffer) => { const body = Buffer.concat([Buffer.from(type), data]); const out = Buffer.alloc(8 + body.length); out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc(body), 4 + body.length); return out; };
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head.set([8, 2, 0, 0, 0], 8);
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(size * 3, 120)]);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(Buffer.concat(Array(size).fill(row)))), chunk("IEND", Buffer.alloc(0))]);
}

test("a photo is stored, a disguised file is refused", async ({ page, account }) => {
  const creator = await account("creator");
  await login(page, creator.email);
  await page.goto("/dashboard/creator/profile");
  const input = page.locator('input[type="file"]').first();
  await input.setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: Buffer.from("<script>alert(1)</script>".repeat(20)) });
  await expect(page.getByText("Use a JPEG, PNG or WebP image.").first()).toBeVisible();
  await input.setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: png() });
  await expect(page.getByText("Picture saved")).toBeVisible();
  await page.goto(`/creators/${creator.username}`);
  const photo = page.getByRole("img", { name: /Photo of/ });
  await expect(photo).toBeVisible();
  await expect.poll(() => photo.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
});

test("people can download and delete their own data", async ({ page, account }) => {
  const creator = await account("creator");
  await login(page, creator.email);
  await page.goto("/dashboard/creator/settings");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download my data" }).click()]);
  const text = (await (await download.createReadStream()).toArray()).join("");
  expect(JSON.parse(text)).toBeTruthy();
  expect(text).toContain(creator.username);
  expect(text).not.toMatch(/token|password/i);

  await page.getByRole("button", { name: "Delete my account" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Current password").fill("wrong-password-1");
  await dialog.getByRole("button", { name: "Delete my account" }).click();
  await expect(dialog.getByText("That is not your current password.")).toBeVisible();
  await dialog.getByLabel("Current password").fill(PASSWORD);
  await dialog.getByRole("button", { name: "Delete my account" }).click();
  await expect(page.getByText("Your account and its data have been deleted.")).toBeVisible();
  expect((await page.goto(`/creators/${creator.username}`))!.status()).toBe(404);
});
