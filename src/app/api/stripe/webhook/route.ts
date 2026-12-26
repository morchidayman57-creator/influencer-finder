import type Stripe from "stripe";
import { getStripe } from "@/lib/stripe/server";
import { syncSubscription } from "@/lib/stripe/sync";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const admin = createAdminClient();
  if (!stripe || !secret || !admin) return Response.json({ error: "Billing is not configured" }, { status: 503 });

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(await request.text(), request.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return Response.json({ error: "Invalid signature" }, { status: 400 });
  }

  // Stripe delivers at least once. The primary key makes sure each event is applied once.
  const { error } = await admin.from("stripe_events").insert({ id: event.id, type: event.type });
  if (error?.code === "23505") return Response.json({ received: true, duplicate: true });
  if (error) return Response.json({ error: "Storage unavailable" }, { status: 500 });

  try {
    switch (event.type) {
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await syncSubscription(admin, event.data.object, event.created);
        break;
      case "invoice.payment_failed": {
        const customer = event.data.object.customer;
        const id = typeof customer === "string" ? customer : customer?.id;
        const { data: row } = id ? await admin.from("subscriptions").select("user_id").eq("stripe_customer_id", id).maybeSingle() : { data: null };
        if (row) await admin.from("notifications").insert({ user_id: row.user_id, type: "payment_failed", data: {} });
        break;
      }
    }
    return Response.json({ received: true });
  } catch (cause) {
    console.error("stripe webhook failed", event.type, event.id, cause);
    await admin.from("stripe_events").delete().eq("id", event.id); // let Stripe retry
    return Response.json({ error: "Processing failed" }, { status: 500 });
  }
}
