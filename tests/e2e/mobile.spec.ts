import { expect, login, test } from "./helpers";

test("menus and filters work on a phone", async ({ page, account }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("link", { name: "Explore creators" }).last().click();
  await expect(page).toHaveURL(/\/explore/);
  await page.getByRole("button", { name: /Filters/ }).click();
  await page.getByRole("combobox", { name: "Platform" }).selectOption("youtube");
  await expect(page).toHaveURL(/platform=youtube/);

  const creator = await account("creator");
  await login(page, creator.email);
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
});
