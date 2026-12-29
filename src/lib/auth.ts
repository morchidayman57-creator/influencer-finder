import "server-only";
import { getLocale } from "next-intl/server";
import { cache } from "react";
import { redirect } from "@/i18n/navigation";
import { isSupabaseConfigured } from "@/lib/env";
import { effectivePlan, PLAN_LIMITS } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";
import type { AccountType } from "@/lib/constants";

type Method = { method: string; timestamp: number };

/** Who holds this session and how they proved it, checked with the auth server once per request. */
export const getLogin = cache(async () => {
  if (!isSupabaseConfigured) return null;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.auth.getClaims();
  const factors = (user.factors ?? []).filter((f) => f.status === "verified");
  const strong = data?.claims.aal === "aal2";
  return {
    user, factors, strong,
    methods: ((data?.claims.amr ?? []) as (Method | string)[]).filter((m): m is Method => typeof m === "object"),
    /** The password was right, but the code from the authenticator app is still missing. */
    pending: factors.length > 0 && !strong,
  };
});

/** The signed-in account. Null for visitors, and for people who have not finished signing in. */
export const getAccount = cache(async () => {
  const login = await getLogin();
  if (!login || login.pending) return null;
  const { user } = login;
  const supabase = await createClient();
  const [{ data: profile }, { data: subscription }, { data: admin }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("subscriptions").select("*").eq("user_id", user.id).maybeSingle(),
    supabase.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle(),
  ]);
  if (!profile) return null;
  const plan = effectivePlan(subscription);
  return {
    id: user.id, email: user.email ?? "", profile, subscription, plan, limits: PLAN_LIMITS[plan], isAdmin: Boolean(admin),
    twoStep: login.factors.length > 0, strong: login.strong,
  };
});
export type Account = NonNullable<Awaited<ReturnType<typeof getAccount>>>;

export async function requireAccount(): Promise<Account> {
  const account = await getAccount();
  const locale = await getLocale();
  if (!account) return redirect({ href: (await getLogin())?.pending ? "/two-factor" : "/login", locale });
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

/** Administrators also need two-step verification. The database applies the same rule. */
export async function requireAdmin(): Promise<Account> {
  const account = await requireAccount();
  const home = `/dashboard/${account.profile.account_type}`;
  if (!account.isAdmin) return redirect({ href: home, locale: await getLocale() });
  if (!account.strong) return redirect({ href: `${home}/settings?protect=admin#security`, locale: await getLocale() });
  return account;
}
