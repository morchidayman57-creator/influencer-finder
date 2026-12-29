import { existsSync, readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { expect, test as base, type Page } from "@playwright/test";
import type { Database } from "../../src/types/database";
import { totp } from "../totp";

if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const match = line.match(/^([A-Z_]+)="?(.*?)"?$/);
    if (match) process.env[match[1]!] ??= match[2]!;
  }
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!url || !["127.0.0.1", "localhost"].includes(new URL(url).hostname)) throw new Error("End-to-end tests only run against a local Supabase");
export const admin = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

export const PASSWORD = "Correct-horse-72";
export const uid = () => crypto.randomUUID().slice(0, 8);
type Account = { id: string; email: string; username: string; secret?: string };

type Fixtures = { account: (type: "creator" | "brand", options?: { plan?: "pro" | "business"; staff?: boolean; twoStep?: boolean; blank?: boolean; locale?: string }) => Promise<Account>; problems: string[] };
export const test = base.extend<Fixtures>({
  /** Ready-made accounts, removed after the test. */
  account: async ({}, provide) => {
    const created: string[] = [];
    await provide(async (type, options = {}) => {
      const email = `${type}-${uid()}@e2e.invalid`, username = `e2e${uid()}`;
      const ticket = await admin.rpc("open_signup", { p_email: email });
      if (ticket.error) throw ticket.error;
      const { data, error } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { account_type: type, first_name: "Sam", last_name: "Tester", country: "FR", date_of_birth: "1990-01-01", terms_accepted: "true", locale: options.locale ?? "en", signup_ticket: ticket.data } });
      if (error) throw error;
      const id = data.user.id;
      created.push(id);
      const must = (r: { error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); };
      if (type === "brand" && !options.blank) must(await admin.from("brand_profiles").update({ company_name: `Company ${username}` }).eq("user_id", id));
      if (type === "creator" && !options.blank) {
        must(await admin.from("creator_profiles").update({ username, display_name: `Creator ${username}`, bio: "I film quiet mornings in busy cities.", price_min: 150 }).eq("user_id", id));
        const { data: category } = await admin.from("categories").select("id").eq("slug", "travel").single();
        must(await admin.from("creator_categories").insert({ creator_id: id, category_id: category!.id }));
        must(await admin.from("social_accounts").insert({ creator_id: id, platform: "tiktok", handle: username, url: `https://example.com/${username}`, followers: 12_000, verification_status: "self_reported" }));
        must(await admin.from("creator_profiles").update({ is_published: true }).eq("user_id", id));
      }
      if (options.plan) must(await admin.from("subscriptions").upsert({ user_id: id, plan: options.plan, status: "active", source: "manual" }));
      if (options.staff) must(await admin.from("admin_users").insert({ user_id: id }));
      return { id, email, username, secret: options.staff || options.twoStep ? await protect(email) : undefined };
    });
    await Promise.all(created.map((id) => admin.auth.admin.deleteUser(id)));
  },
  /** Any browser error, security-policy violation or missing translation fails the test. */
  problems: [async ({ page }, provide) => {
    const problems: string[] = [];
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("console", (m) => { if (m.type() === "error" && !/status of 40[0-9]/.test(m.text())) problems.push(m.text()); });
    await provide(problems);
    expect(problems).toEqual([]);
  }, { auto: true }],
});
export { expect };

/** Turns on two-step verification and returns the authenticator app's secret. */
async function protect(email: string): Promise<string> {
  const { auth } = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const signedIn = await auth.signInWithPassword({ email, password: PASSWORD });
  if (signedIn.error) throw signedIn.error;
  const { data, error } = await auth.mfa.enroll({ factorType: "totp", friendlyName: "Test" });
  if (error) throw error;
  const confirmed = await auth.mfa.challengeAndVerify({ factorId: data.id, code: totp(data.totp.secret) });
  if (confirmed.error) throw confirmed.error;
  await auth.signOut({ scope: "local" });
  return data.totp.secret;
}

export async function login(page: Page, email: string, password = PASSWORD, secret?: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  if (secret) {
    await page.waitForURL(/\/two-factor/);
    await page.getByLabel("6-digit code").fill(totp(secret));
    await page.getByRole("button", { name: "Finish logging in" }).click();
  }
  await page.waitForURL(/\/dashboard\//);
}

/** Waits for an email in the local inbox and returns the link inside it. */
export async function emailedLink(to: string, count = 1): Promise<{ link: string; subject: string }> {
  let message: { ID: string; Subject: string } | undefined;
  await expect.poll(async () => {
    const found = await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`)).json() as { messages: { ID: string; Subject: string }[] };
    message = found.messages[0];
    return found.messages.length;
  }, { timeout: 15_000 }).toBeGreaterThanOrEqual(count);
  const { HTML } = await (await fetch(`${MAILPIT}/api/v1/message/${message!.ID}`)).json() as { HTML: string };
  return { link: HTML.match(/href="([^"]+)"/)![1]!.replaceAll("&amp;", "&"), subject: message!.Subject };
}
