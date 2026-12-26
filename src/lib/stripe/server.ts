import "server-only";
import Stripe from "stripe";
import type { Plan } from "@/lib/plans";

let client: Stripe | null = null;

/** Null until STRIPE_SECRET_KEY is set. Callers then say that billing is not available. */
export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  return (client ??= new Stripe(key, { appInfo: { name: "Influencer Finder" } }));
}

export const priceFor = (plan: Exclude<Plan, "free">) =>
  ({ pro: process.env.STRIPE_PRICE_PRO, business: process.env.STRIPE_PRICE_BUSINESS })[plan];

export function planForPrice(priceId: string | undefined): Plan | null {
  if (!priceId) return null;
  if (priceId === process.env.STRIPE_PRICE_PRO) return "pro";
  if (priceId === process.env.STRIPE_PRICE_BUSINESS) return "business";
  return null;
}

export const isBillingConfigured = () => Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_PRO && process.env.STRIPE_PRICE_BUSINESS);
