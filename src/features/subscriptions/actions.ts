"use server";

import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getPathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { failure, type ActionState } from "@/lib/action";
import { requireAccount, type Account } from "@/lib/auth";
import { SITE_URL } from "@/lib/env";
import { rateLimit } from "@/lib/security/rate-limit";
import { getStripe, isBillingConfigured, priceFor } from "@/lib/stripe/server";
import { createAdminClient } from "@/lib/supabase/admin";

const tooMany = async (a: Account) => !(await rateLimit("billing", 20, 3600, a.id));
const LIVE = ["active", "trialing", "past_due"];
const hasLiveSubscription = (a: Account) => a.subscription?.source === "stripe" && LIVE.includes(a.subscription.status);

async function returnUrl(account: Account, query = "") {
  const href = `/dashboard/${account.profile.account_type}/settings`;
  return `${SITE_URL}${getPathname({ href, locale: (await getLocale()) as Locale })}${query}#billing`;
}

/** Sends the browser to Stripe. Nothing is unlocked here: the plan changes when the signed webhook arrives. */
export async function startCheckout(_: ActionState, form: FormData): Promise<ActionState> {
  const account = await requireAccount();
  const plan = z.enum(["pro", "business"]).safeParse(form.get("plan"));
  if (!plan.success) return failure("unexpected");
  const stripe = getStripe();
  const admin = createAdminClient();
  const price = priceFor(plan.data);
  if (!stripe || !admin || !price || !isBillingConfigured()) return failure("billing_not_configured");
  if (await tooMany(account)) return failure("rate_limited");
  if (hasLiveSubscription(account)) return openBillingPortal();

  let url: string | null = null;
  try {
    let customer = account.subscription?.stripe_customer_id;
    if (!customer) {
      const created = await stripe.customers.create(
        { email: account.email, metadata: { user_id: account.id }, preferred_locales: [account.profile.preferred_locale] },
        { idempotencyKey: `customer-${account.id}` },
      );
      customer = created.id;
      const { error } = await admin.from("subscriptions").upsert({ user_id: account.id, stripe_customer_id: customer }, { onConflict: "user_id" });
      if (error) throw error;
    }
    const session = await stripe.checkout.sessions.create({
      mode: "subscription", customer, client_reference_id: account.id,
      line_items: [{ price, quantity: 1 }],
      subscription_data: { metadata: { user_id: account.id } },
      allow_promotion_codes: true, billing_address_collection: "auto",
      locale: account.profile.preferred_locale === "fr" ? "fr" : "en",
      success_url: await returnUrl(account, "?checkout=done"),
      cancel_url: await returnUrl(account),
    });
    url = session.url;
  } catch (cause) {
    console.error("checkout failed", cause);
  }
  if (!url) return failure("billing_failed");
  redirect(url);
}

export async function openBillingPortal(): Promise<ActionState> {
  const account = await requireAccount();
  const stripe = getStripe();
  const customer = account.subscription?.stripe_customer_id;
  if (!stripe || !customer) return failure("billing_not_configured");
  if (await tooMany(account)) return failure("rate_limited");
  let url: string | null = null;
  try {
    url = (await stripe.billingPortal.sessions.create({ customer, return_url: await returnUrl(account) })).url;
  } catch (cause) {
    console.error("billing portal failed", cause);
  }
  if (!url) return failure("billing_failed");
  redirect(url);
}

/** Cancels at the end of the paid period, or undoes that. The webhook then updates our copy. */
export async function setCancellation(_: ActionState, form: FormData): Promise<ActionState> {
  const account = await requireAccount();
  const stripe = getStripe();
  const id = account.subscription?.stripe_subscription_id;
  if (!stripe || !id || !hasLiveSubscription(account)) return failure("billing_not_configured");
  if (await tooMany(account)) return failure("rate_limited");
  try {
    await stripe.subscriptions.update(id, { cancel_at_period_end: form.get("cancel") === "true" });
  } catch (cause) {
    console.error("subscription update failed", cause);
    return failure("billing_failed");
  }
  return { ok: true, at: Date.now() };
}
