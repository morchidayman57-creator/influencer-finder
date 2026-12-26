import { describe, expect, it } from "vitest";
import { activeFilterCount, parseSearch, toQuery } from "@/features/search/params";
import { effectivePlan, type SubscriptionRow } from "@/lib/plans";

describe("search parameters", () => {
  it("drops anything invalid instead of failing", () => {
    expect(parseSearch({ platform: "myspace", country: "france", followers: "lots", page: "-3", sort: "; drop table", minBudget: "abc", category: "gaming" }))
      .toMatchObject({ platform: undefined, country: undefined, followers: undefined, page: 1, sort: "relevant", minBudget: undefined, category: "gaming" });
  });
  it("ignores empty fields and repeated parameters", () => expect(parseSearch({ q: "", minBudget: "", platform: ["tiktok", "youtube"] })).toEqual({ platform: "tiktok", currency: "EUR", sort: "relevant", page: 1 }));
  it("survives a round trip through the address bar", () => {
    const query = { q: "surf", platform: "tiktok", followers: "10k-50k", sort: "price", currency: "USD", verified: "true" };
    expect(toQuery(parseSearch(query))).toEqual(query);
    expect(activeFilterCount(parseSearch(query))).toBe(3);
  });
});

describe("effectivePlan", () => {
  const now = Date.parse("2026-06-15T00:00:00Z");
  const sub = (over: Partial<SubscriptionRow>): SubscriptionRow => ({ plan: "pro", status: "active", source: "stripe", current_period_end: "2026-07-01T00:00:00Z", cancel_at_period_end: false, ...over });
  it.each([
    [null, "free"], [sub({}), "pro"], [sub({ status: "trialing" }), "pro"], [sub({ cancel_at_period_end: true }), "pro"],
    [sub({ status: "canceled" }), "free"], [sub({ status: "incomplete" }), "free"], [sub({ status: "unpaid" }), "free"], [sub({ status: "inactive" }), "free"],
    [sub({ status: "past_due", current_period_end: "2026-06-12T00:00:00Z" }), "pro"], [sub({ status: "past_due", current_period_end: "2026-06-01T00:00:00Z" }), "free"],
    [sub({ source: "manual", plan: "business", current_period_end: null }), "business"], [sub({ source: "manual", current_period_end: "2026-06-01T00:00:00Z" }), "free"],
  ])("case %#", (row, plan) => expect(effectivePlan(row, now)).toBe(plan));
});
