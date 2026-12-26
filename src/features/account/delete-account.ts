import "server-only";
import { getStripe } from "@/lib/stripe/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Removes the login and, through foreign keys, everything that belongs to it.
 * Billing stops first: if Stripe cannot be reached, nothing is deleted, so nobody pays for a closed account.
 * Callers must already have checked that the request is allowed. Returns an error key, or null.
 */
export async function deleteAccount(userId: string): Promise<string | null> {
  const admin = createAdminClient();
  if (!admin) return "service_unavailable";

  const { data: sub } = await admin.from("subscriptions").select("stripe_subscription_id, status").eq("user_id", userId).maybeSingle();
  if (sub?.stripe_subscription_id && ["active", "trialing", "past_due", "unpaid", "paused", "incomplete"].includes(sub.status)) {
    const stripe = getStripe();
    if (!stripe) return "billing_not_configured";
    try {
      await stripe.subscriptions.cancel(sub.stripe_subscription_id);
    } catch (cause) {
      console.error("could not cancel subscription before deletion", cause);
      return "billing_failed";
    }
  }

  for (const bucket of ["avatars", "logos", "portfolio"]) {
    const { data: files } = await admin.storage.from(bucket).list(userId, { limit: 1000 });
    if (files?.length) await admin.storage.from(bucket).remove(files.map((f) => `${userId}/${f.name}`));
  }
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    console.error("account deletion failed", error.message);
    return "unexpected";
  }
  return null;
}
