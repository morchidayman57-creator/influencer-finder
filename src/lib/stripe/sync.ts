import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type Stripe from "stripe";
import type { Database } from "@/types/database";
import { planForPrice } from "./server";

type Admin = SupabaseClient<Database>;
const LIVE = ["active", "trialing", "past_due"];

/** Copies one Stripe subscription into our table. The webhook is the only caller, so Stripe stays the source of truth. */
export async function syncSubscription(admin: Admin, sub: Stripe.Subscription, eventCreated: number) {
  const customer = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const { data: row, error } = await admin.from("subscriptions").select("*").eq("stripe_customer_id", customer).maybeSingle();
  if (error) throw error;
  // The customer was created by our checkout action. Anything else is not ours to act on.
  if (!row) throw new Error(`No account for Stripe customer ${customer}`);

  const eventAt = new Date(eventCreated * 1000);
  const sameSubscription = row.stripe_subscription_id === sub.id;
  if (sameSubscription && row.last_event_at && Date.parse(row.last_event_at) > eventAt.getTime()) return; // delivered out of order
  if (!sameSubscription && row.stripe_subscription_id && LIVE.includes(row.status) && !LIVE.includes(sub.status)) return; // an older one ended

  const item = sub.items.data[0];
  const plan = planForPrice(item?.price.id);
  if (!plan) throw new Error(`Stripe price ${item?.price.id} is not mapped to a plan`);

  const { error: writeError } = await admin.from("subscriptions").update({
    plan, status: sub.status, source: "stripe",
    stripe_subscription_id: sub.id, stripe_price_id: item!.price.id,
    current_period_end: new Date(item!.current_period_end * 1000).toISOString(),
    cancel_at_period_end: sub.cancel_at_period_end || Boolean(sub.cancel_at),
    last_event_at: eventAt.toISOString(),
  }).eq("user_id", row.user_id);
  if (writeError) throw writeError;
  if (row.plan !== plan || row.status !== sub.status) {
    await admin.from("notifications").insert({ user_id: row.user_id, type: LIVE.includes(sub.status) ? "plan_changed" : "plan_ended", data: { plan } });
  }
}
