import "server-only";
import { getLocale } from "next-intl/server";
import { cache } from "react";
import { redirect } from "@/i18n/navigation";
import { isSupabaseConfigured } from "@/lib/env";
import { effectivePlan, PLAN_LIMITS } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";
import type { AccountType } from "@/lib/constants";

/** The signed-in account, checked with the auth server once per request. Null for visitors. */
export const getAccount = cache(async () => {
  if (!isSupabaseConfigured) return null;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const [{ data: profile }, { data: subscription }, { data: admin }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("subscriptions").select("*").eq("user_id", user.id).maybeSingle(),
    supabase.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle(),
  ]);
  if (!profile) return null;
  const plan = effectivePlan(subscription);
  return { id: user.id, email: user.email ?? "", profile, subscription, plan, limits: PLAN_LIMITS[plan], isAdmin: Boolean(admin) };
});
export type Account = NonNullable<Awaited<ReturnType<typeof getAccount>>>;

export async function requireAccount(): Promise<Account> {
  const account = await getAccount();
  const locale = await getLocale();
  if (!account) return redirect({ href: "/login", locale });
  if (account.profile.status === "suspended") return redirect({ href: "/account-suspended", locale });
  return account;
}

export async function requireType(type: AccountType): Promise<Account> {
  const account = await requireAccount();
  if (account.profile.account_type !== type) {
    return redirect({ href: `/dashboard/${account.profile.account_type}`, locale: await getLocale() });
  }
  return account;
}

export async function requireAdmin(): Promise<Account> {
  const account = await requireAccount();
  if (!account.isAdmin) return redirect({ href: `/dashboard/${account.profile.account_type}`, locale: await getLocale() });
  return account;
}
