export const PLANS = ["free", "pro", "business"] as const;
export type Plan = (typeof PLANS)[number];

/**
 * Mirrors public.plan_limits, which is what actually enforces these numbers.
 * An integration test fails if the two disagree.
 */
export const PLAN_LIMITS: Record<Plan, {
  priceEur: number;
  maxFavorites: number | null;
  messagesPerDay: number;
  conversationsPerDay: number;
  analyticsDays: number;
  advancedSearch: boolean;
  extendedSearch: boolean;
  campaigns: boolean;
  maxTeamMembers: number;
}> = {
  free: { priceEur: 0, maxFavorites: 5, messagesPerDay: 20, conversationsPerDay: 5, analyticsDays: 0, advancedSearch: false, extendedSearch: false, campaigns: false, maxTeamMembers: 0 },
  pro: { priceEur: 19.99, maxFavorites: null, messagesPerDay: 200, conversationsPerDay: 30, analyticsDays: 30, advancedSearch: true, extendedSearch: false, campaigns: false, maxTeamMembers: 0 },
  business: { priceEur: 49.99, maxFavorites: null, messagesPerDay: 1000, conversationsPerDay: 100, analyticsDays: 90, advancedSearch: true, extendedSearch: true, campaigns: true, maxTeamMembers: 10 },
};

export type SubscriptionRow = {
  plan: Plan; status: string; source: string; current_period_end: string | null; cancel_at_period_end: boolean;
};

const WEEK = 7 * 24 * 60 * 60 * 1000;

/** The same rule as private.current_plan() in the database. */
export function effectivePlan(sub: SubscriptionRow | null | undefined, now = Date.now()): Plan {
  if (!sub) return "free";
  const end = sub.current_period_end ? Date.parse(sub.current_period_end) : null;
  if (sub.source === "manual") return sub.status === "active" && (end === null || end > now) ? sub.plan : "free";
  if (sub.status === "active" || sub.status === "trialing") return sub.plan;
  if (sub.status === "past_due" && end !== null && end > now - WEEK) return sub.plan;
  return "free";
}
