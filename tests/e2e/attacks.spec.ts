import { admin, expect, login, PASSWORD, test, uid } from "./helpers";

/** A conversation with one message, as the database would have created it for these two. */
async function talk(brand: string, creator: string, body: string) {
  const { data, error } = await admin.from("conversations").insert({ brand_id: brand, creator_id: creator }).select("id").single();
  if (error) throw error;
  for (const r of [await admin.from("conversation_participants").insert([brand, creator].map((user_id) => ({ conversation_id: data.id, user_id }))), await admin.from("messages").insert({ conversation_id: data.id, sender_id: brand, body })]) if (r.error) throw r.error;
  return data.id;
}
const SCRIPT = `<script>window.hacked=true</script><img src=x onerror="window.hacked=true">`;

test("scripts typed into profiles, messages and the address are shown as plain text", async ({ page, account }) => {
  const [creator, brand] = [await account("creator"), await account("brand", { plan: "pro" })];
  const clean = async () => {
    expect(await page.evaluate(() => "hacked" in window)).toBe(false);
    expect(await page.locator('img[src="x"]').count()).toBe(0);
  };
  await login(page, creator.email);
  await page.goto("/dashboard/creator/profile");
  await page.getByLabel("Display name").fill(`Zed ${SCRIPT}`.slice(0, 80));
  await page.getByLabel("Introduction").fill(`I film quiet mornings. ${SCRIPT} "><svg onload=alert(1)>`);
  await page.getByRole("button", { name: "Save" }).first().click();
  await expect(page.getByText(/saved/i).first()).toBeVisible();
  const { data } = await admin.from("creator_profiles").select("bio").eq("user_id", creator.id).single();
  expect(data!.bio).toContain("<script>"); // kept as typed, never run

  await page.goto(`/creators/${creator.username}`);
  await expect(page.getByText("<script>window.hacked=true</script>").first()).toBeVisible();
  await clean();
  for (const address of [`/explore?q=${encodeURIComponent(SCRIPT)}`, `/login?error=${encodeURIComponent(SCRIPT)}&next=javascript:window.hacked=true`, `/verify-email?email=${encodeURIComponent(SCRIPT)}`, `/fr/explore?q=%22%3E%3Csvg/onload=window.hacked=true%3E`]) {
    await page.goto(address);
    await clean();
  }

  const conversation = await talk(brand.id, creator.id, SCRIPT);
  await page.goto(`/dashboard/creator/messages?c=${conversation}`);
  await expect(page.getByText("<script>window.hacked=true</script>").first()).toBeVisible();
  await clean();
});

test("password guessing is stopped, even from many addresses", async ({ page, account, request }) => {
  const brand = await account("brand");
  await page.goto("/login");
  const attempt = async (password: string) => {
    await page.getByLabel("Email").fill(brand.email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    const answered = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/login"));
    await page.getByRole("button", { name: "Log in" }).click();
    await answered;
  };
  for (let i = 0; i < 10; i++) {
    await page.setExtraHTTPHeaders({ "x-real-ip": `203.0.113.${i + 1}` });
    await attempt(`Guess-number-${i}-${uid()}`);
    await expect(page.getByText("The email or password is wrong.").first()).toBeVisible();
  }
  await attempt(PASSWORD); // even the right one has to wait now
  await expect(page.getByText("Too many attempts.").first()).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
  expect((await request.get("/dashboard/brand", { maxRedirects: 0 })).status()).toBe(307);
});

test("another member's private pages do not exist for you", async ({ page, account }) => {
  const [owner, stranger, creator] = [await account("brand", { plan: "business" }), await account("brand", { plan: "business" }), await account("creator")];
  const idOf = (r: { data: { id: string } | null; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return r.data!.id; };
  const campaign = idOf(await admin.from("campaigns").insert({ brand_id: owner.id, name: "Secret launch" }).select("id").single());
  const conversation = await talk(owner.id, creator.id, "Secret launch on Monday");
  const proposal = idOf(await admin.from("collaboration_requests").insert({ brand_id: owner.id, creator_id: creator.id, campaign_name: "Secret launch", description: "Two videos about our kayaks.", platform: "tiktok", content_format: "video", budget: 900, currency: "EUR", deliverables: "Two videos", deadline: "2030-01-01" }).select("id").single());
  const pages = [`/dashboard/brand/campaigns/${campaign}`, `/dashboard/brand/collaborations/${proposal}`], chat = `/dashboard/brand/messages?c=${conversation}`;
  await login(page, owner.email);
  for (const path of [...pages, chat]) {
    await page.goto(path);
    await expect(page.getByText("Secret launch").first()).toBeVisible();
  }
  await page.context().clearCookies();
  await login(page, stranger.email);
  for (const path of [...pages, chat]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: path === chat ? "Messages" : "This page does not exist" })).toBeVisible();
    await expect(page.getByText("Secret launch")).toHaveCount(0);
  }
  for (const path of ["/admin", "/admin/users", "/admin/reports", "/admin/support"]) {
    await page.goto(path);
    await expect(page).not.toHaveURL(new RegExp(`${path}$`));
  }
});

test("a made-up confirmation link confirms nothing", async ({ page }) => {
  for (const query of ["code=fake", "code=1%27%20or%201=1", "token_hash=fake&type=signup", "token_hash=fake&type=admin", "next=https://evil.example"]) {
    await page.goto(`/auth/confirm?${query}`);
    await expect(page).toHaveURL(/localhost:3000\/login\?error=link$/);
  }
});
