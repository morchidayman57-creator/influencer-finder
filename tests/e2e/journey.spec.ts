import type { Page } from "@playwright/test";
import { admin, emailedLink, expect, PASSWORD, test, uid } from "./helpers";

async function register(page: Page, type: "Creator" | "Brand", email: string, name: string) {
  await page.goto("/register");
  await page.getByText(type, { exact: true }).click();
  await page.getByLabel("First name").fill(name);
  await page.getByLabel("Last name").fill("Journey");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByLabel("Country").selectOption("FR");
  await page.getByLabel("Date of birth").fill("1992-04-05");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible();
  const { link, subject } = await emailedLink(email);
  expect(subject).toBe("Confirm your email");
  await page.goto(link);
  await page.waitForURL(/\/dashboard\//);
}

test("a creator and a brand go from sign-up to a reviewed collaboration", async ({ page: creator, browser }) => {
  test.setTimeout(150_000);
  const id = uid(), username = `journey.${id}`, word = `kayak${id}`;
  const emails = { creator: `jc-${id}@e2e.invalid`, brand: `jb-${id}@e2e.invalid` };
  const brand = await (await browser.newContext()).newPage();
  await Promise.all([register(creator, "Creator", emails.creator, "Nora"), register(brand, "Brand", emails.brand, "Ivan")]);

  await test.step("the creator completes and publishes a profile", async () => {
    await expect(creator.getByRole("heading", { name: "Hello Nora" })).toBeVisible();
    await creator.getByRole("link", { name: "Social accounts" }).first().click();
    await creator.getByRole("button", { name: "Add an account" }).first().click();
    const dialog = creator.getByRole("dialog");
    await dialog.getByRole("combobox", { name: "Platform" }).selectOption("tiktok");
    await dialog.getByLabel("Account name").fill(`@${username}`);
    await dialog.getByLabel("Followers").fill("15300");
    await dialog.getByRole("button", { name: "Save account" }).click();
    await expect(dialog).toBeHidden();
    await expect(creator.getByText("Self-reported", { exact: true }).first()).toBeVisible();

    await creator.getByRole("link", { name: "Public profile" }).first().click();
    await expect(creator.getByRole("button", { name: "Publish profile" })).toBeDisabled();
    await creator.getByLabel("Display name").fill("Nora Journey");
    await creator.getByLabel("Username").fill(username);
    await creator.getByLabel("Introduction").fill(`Slow river trips by ${word}, filmed from the water.`);
    await creator.getByText("Travel", { exact: true }).click();
    await creator.getByText("French", { exact: true }).click();
    await creator.getByLabel("Price from").fill("250");
    await creator.getByRole("button", { name: "Save profile" }).click();
    await expect(creator.getByText("Profile saved")).toBeVisible();
    await creator.getByRole("button", { name: "Publish profile" }).click();
    await expect(creator.getByText("Your profile is live")).toBeVisible();
  });

  await test.step("the brand adds its company, searches and saves the creator", async () => {
    await brand.goto("/dashboard/brand/profile");
    await brand.getByLabel("Company name").fill(`Paddle ${id}`);
    await brand.getByRole("button", { name: "Save company" }).click();
    await expect(brand.getByText("Company saved")).toBeVisible();
    await brand.goto("/explore");
    await brand.getByRole("searchbox").fill(word);
    await expect(brand.getByText("1 creator.", { exact: false })).toBeVisible();
    await expect(brand).toHaveURL(new RegExp(word));
    await brand.getByRole("button", { name: "Save Nora Journey to favorites" }).click();
    await expect(brand.getByRole("button", { name: "Remove Nora Journey from favorites" })).toBeVisible();
    await brand.goto("/dashboard/brand/favorites");
    await expect(brand.getByRole("link", { name: "Nora Journey" })).toBeVisible();
  });

  await test.step("they chat, and messages arrive without reloading", async () => {
    await brand.goto(`/creators/${username}`);
    await brand.getByRole("button", { name: "Contact" }).click();
    await brand.getByRole("dialog").getByLabel("Message").fill("Hello Nora, we make paddles.");
    await brand.getByRole("dialog").getByRole("button", { name: "Send message" }).click();
    await brand.waitForURL(/messages/);
    await creator.goto("/dashboard/creator/messages");
    await creator.getByText(`Paddle ${id}`).first().click();
    await expect(creator.getByRole("log").getByText("Hello Nora, we make paddles.")).toBeVisible();
    await expect(creator.getByRole("link", { name: "Messages", exact: true })).toBeVisible(); // the unread counter is gone
    await creator.getByLabel("Write a message").fill("Hi! Tell me more.");
    await creator.getByRole("button", { name: "Send" }).click();
    await expect(brand.getByRole("log").getByText("Hi! Tell me more.")).toBeVisible();
    await brand.getByLabel("Write a message").fill("A proposal is on its way.");
    await brand.getByRole("button", { name: "Send" }).click();
    await expect(creator.getByRole("log").getByText("A proposal is on its way.")).toBeVisible();
    await expect(brand.getByText("Read", { exact: true })).toBeVisible();
  });

  await test.step("a proposal is negotiated, accepted, completed and reviewed", async () => {
    await brand.goto(`/creators/${username}`);
    await brand.getByRole("link", { name: "Send a proposal" }).click();
    await brand.getByLabel("Campaign name").fill("River season");
    await brand.getByLabel("Description").fill("One day on the river with our new paddle.");
    await brand.getByLabel("Deliverables").fill("1 video");
    await brand.getByLabel("Budget").fill("300");
    await brand.getByLabel("Deadline").fill(new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10));
    await brand.getByRole("button", { name: "Send proposal" }).click();
    await brand.waitForURL(/collaborations\/[0-9a-f-]{36}/);

    await creator.goto("/dashboard/creator/collaborations");
    await creator.getByRole("link", { name: /River season/ }).click();
    await creator.getByRole("button", { name: "Request changes" }).click();
    await creator.getByRole("dialog").getByLabel("Note").fill("Could you do 450?");
    await creator.getByRole("dialog").getByRole("button", { name: "Request changes" }).click();
    await expect(creator.getByText("Negotiation").first()).toBeVisible();

    await expect(brand.getByText("Could you do 450?")).toBeVisible({ timeout: 15_000 });
    await brand.getByRole("button", { name: "Revise terms" }).click();
    await brand.getByRole("dialog").getByLabel("Budget").fill("450");
    await brand.getByRole("dialog").getByRole("button", { name: "Send new terms" }).click();
    await expect(brand.getByText("Pending").first()).toBeVisible();

    await expect(creator.getByText("€450").first()).toBeVisible({ timeout: 15_000 });
    await creator.getByRole("button", { name: "Accept" }).click();
    await creator.getByRole("dialog").getByRole("button", { name: "Accept" }).click();
    await expect(creator.getByText("Accepted").first()).toBeVisible();

    await brand.getByRole("button", { name: "Mark as completed" }).click({ timeout: 15_000 });
    await brand.getByRole("dialog").getByRole("button", { name: "Mark as completed" }).click();
    await brand.getByRole("button", { name: "Leave a review" }).click();
    await brand.getByRole("dialog").getByText("5 out of 5").click();
    await brand.getByRole("dialog").getByLabel("Comment").fill("Careful, funny and on time.");
    await brand.getByRole("dialog").getByRole("button", { name: "Post review" }).click();
    await expect(brand.getByText("You rated this collaboration 5 out of 5.")).toBeVisible();

    const visitor = await (await browser.newContext()).newPage();
    await visitor.goto(`/creators/${username}`);
    await expect(visitor.getByText("Careful, funny and on time.")).toBeVisible();
    await expect(visitor.locator("body")).not.toContainText(emails.creator);
  });

  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  await Promise.all(data.users.filter((u) => Object.values(emails).includes(u.email ?? "")).map((u) => admin.auth.admin.deleteUser(u.id)));
});
