import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll } from "vitest";
import { totp } from "../totp";
import type { Database } from "@/types/database";

export type Db = SupabaseClient<Database>;
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const auth = { persistSession: false, autoRefreshToken: false };
export const admin: Db = createClient<Database>(URL_, process.env.SUPABASE_SECRET_KEY!, { auth });
/** What anyone can do with the key that ships to the browser. */
export const anonymous = (): Db => createClient<Database>(URL_, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth });

export type User = { id: string; email: string; db: Db };
const created: string[] = [];
afterAll(async () => { await Promise.all(created.map((id) => admin.auth.admin.deleteUser(id))); });

export const uid = () => crypto.randomUUID().slice(0, 8);
export const PASSWORD = "Correct-horse-72";
export const metadata = (type: string, over = {}) => ({ account_type: type, first_name: "Test", last_name: "Person", country: "FR", date_of_birth: "1990-01-01", terms_accepted: "true", locale: "en", ...over });

/** What our server asks for before each registration. */
export const ticket = async (email: string) => ok(await admin.rpc("open_signup", { p_email: email }));

export async function user(type: "creator" | "brand", over = {}): Promise<User> {
  const email = `${type}-${uid()}@test.invalid`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { ...metadata(type, over), signup_ticket: await ticket(email) } });
  if (error) throw error;
  created.push(data.user.id);
  const db = anonymous();
  const { error: failed } = await db.auth.signInWithPassword({ email, password: PASSWORD });
  if (failed) throw failed;
  return { id: data.user.id, email, db };
}

/** Turns on two-step verification. The session it is done from is upgraded. Returns the app's secret. */
export async function protect(u: User): Promise<{ factor: string; secret: string }> {
  const { data, error } = await u.db.auth.mfa.enroll({ factorType: "totp", friendlyName: "Test" });
  if (error) throw error;
  await secondStep(u.db, data.id, data.totp.secret);
  return { factor: data.id, secret: data.totp.secret };
}
export async function secondStep(db: Db, factor: string, secret: string) {
  const { error } = await db.auth.mfa.challengeAndVerify({ factorId: factor, code: totp(secret) });
  if (error) throw error;
}
/** An administrator who finished signing in with a code. */
export async function staff(): Promise<User> {
  const u = await user("brand");
  ok(await admin.from("admin_users").insert({ user_id: u.id }));
  await protect(u);
  return u;
}

export async function brand(plan?: "pro" | "business"): Promise<User> {
  const u = await user("brand");
  ok(await u.db.from("brand_profiles").update({ company_name: `Brand ${uid()}` }).eq("user_id", u.id));
  if (plan) ok(await admin.from("subscriptions").upsert({ user_id: u.id, plan, status: "active", source: "manual" }));
  return u;
}

type CreatorOptions = { country?: string; price?: number; currency?: string; categories?: string[]; languages?: string[]; followers?: number; views?: number; engagement?: number; platform?: "tiktok" | "instagram" | "youtube"; bio?: string; name?: string };
/** A creator who filled in and published a profile through their own session, as the app does. */
export async function creator(o: CreatorOptions = {}): Promise<User & { username: string }> {
  const u = await user("creator");
  const username = `t${uid()}`;
  ok(await u.db.from("creator_profiles").update({ username, display_name: o.name ?? `Creator ${username}`, bio: o.bio ?? "A test creator with a long enough bio.", country: o.country ?? "FR", languages: o.languages ?? ["fr"], price_min: o.price ?? 100, currency: o.currency ?? "EUR" }).eq("user_id", u.id));
  const { data: categories } = await admin.from("categories").select("id, slug").in("slug", o.categories ?? ["travel"]);
  ok(await u.db.from("creator_categories").insert(categories!.map((c) => ({ creator_id: u.id, category_id: c.id }))));
  ok(await u.db.from("social_accounts").insert({ creator_id: u.id, platform: o.platform ?? "tiktok", handle: username, url: `https://www.${o.platform ?? "tiktok"}.com/@${username}`, followers: o.followers ?? 5000, avg_views: o.views ?? 1000, engagement_rate: o.engagement ?? 5 }));
  ok(await u.db.from("creator_profiles").update({ is_published: true }).eq("user_id", u.id));
  return { ...u, username };
}

export function ok<R extends { data: unknown; error: { message: string } | null }>(result: R): NonNullable<R["data"]> {
  if (result.error) throw new Error(result.error.message);
  return result.data as NonNullable<R["data"]>;
}
/** The error code raised by the database, or null when the call went through. */
export const code = (result: { error: { message: string } | null }) => result.error?.message ?? null;
export const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
export const proposal = (b: User, c: User, over = {}) => ({ brand_id: b.id, creator_id: c.id, campaign_name: "Spring launch", description: "One honest video about our boots.", platform: "tiktok" as const, content_format: "video", budget: 500, currency: "EUR", deliverables: "1 video", deadline: inDays(20), ...over });
