import { beforeAll, describe, expect, it } from "vitest";
import { PLAN_LIMITS, PLANS } from "@/lib/plans";
import { admin, anonymous, brand, code, creator, ok, uid, type User } from "./helpers";

describe("search", () => {
  const word = `zq${uid()}`;
  let small: User, big: User, dollars: User, free: User, pro: User, business: User;
  beforeAll(async () => {
    [small, big, dollars, free, pro, business] = await Promise.all([
      creator({ bio: `${word} surfing around Portugal`, country: "PT", languages: ["pt", "en"], categories: ["travel"], followers: 5_000, views: 900, engagement: 9, price: 100 }),
      creator({ bio: `${word} gaming all night long`, country: "FR", languages: ["fr"], categories: ["gaming", "comedy"], followers: 250_000, views: 60_000, engagement: 3, price: 900, platform: "youtube" }),
      creator({ bio: `${word} cooking for students`, country: "US", languages: ["en"], categories: ["food"], followers: 60_000, views: 20_000, engagement: 5, price: 50, currency: "USD", platform: "instagram" }),
      brand(), brand("pro"), brand("business"),
    ]);
  });
  const ids = async (who: { rpc: User["db"]["rpc"] }, args = {}) => ok(await who.rpc("search_creators", { p_query: word, ...args })).map((r) => r.user_id);
  const same = (a: string[], ...users: User[]) => expect([...a].sort()).toEqual(users.map((u) => u.id).sort());

  it("finds by keyword, name and username", async () => {
    same(await ids(anonymous()), small, big, dollars);
    const { username } = ok(await admin.from("creator_profiles").select("username").eq("user_id", big.id).single());
    same(await ids(anonymous(), { p_query: username! }), big);
    expect(await ids(anonymous(), { p_query: "%" })).not.toContain(small.id);
  });
  it.each([
    ["platform", { p_platform: "youtube" }, () => [big]], ["country", { p_country: "PT" }, () => [small]], ["language", { p_language: "en" }, () => [small, dollars]],
    ["category", { p_category: "comedy" }, () => [big]], ["followers", { p_min_followers: 10_000, p_max_followers: 100_000 }, () => [dollars]],
    ["a combination", { p_language: "en", p_platform: "tiktok" }, () => [small]], ["no match", { p_country: "PT", p_platform: "youtube" }, () => []],
  ] as [string, object, () => User[]][])("filters by %s", async (_, args, expected) => same(await ids(anonymous(), args), ...expected()));

  it("sorts", async () => {
    expect(await ids(anonymous(), { p_sort: "followers" })).toEqual([big.id, dollars.id, small.id]);
    expect(await ids(anonymous(), { p_sort: "views" })).toEqual([big.id, dollars.id, small.id]);
    expect(await ids(anonymous(), { p_sort: "price", p_currency: "EUR" })).toEqual([small.id, big.id, dollars.id]);
  });
  it("paginates and reports the total", async () => {
    const page = ok(await anonymous().rpc("search_creators", { p_query: word, p_page: 2, p_page_size: 2, p_sort: "followers" }));
    expect(page.map((r) => r.user_id)).toEqual([small.id]);
    expect(Number(page[0]!.total_count)).toBe(3);
  });
  it("applies paid filters only for plans that include them", async () => {
    const budget = { p_min_budget: 50, p_max_budget: 200, p_currency: "EUR" };
    same(await ids(pro.db, budget), small);
    same(await ids(pro.db, { p_min_engagement: 8 }), small);
    same(await ids(business.db, { p_min_views: 10_000 }), big, dollars);
    same(await ids(business.db, { p_verified_only: true }));
    for (const [who, args] of [[anonymous(), budget], [free.db, budget], [pro.db, { p_min_views: 10_000 }], [pro.db, { p_verified_only: true }]] as const) same(await ids(who, args), small, big, dollars);
  });
});

it("the limits shown in the app are the limits enforced by the database", async () => {
  const rows = ok(await anonymous().from("plan_limits").select("*"));
  for (const plan of PLANS) {
    const row = rows.find((r) => r.plan === plan)!, app = PLAN_LIMITS[plan];
    expect({ maxFavorites: row.max_favorites, messagesPerDay: row.messages_per_day, conversationsPerDay: row.conversations_per_day, analyticsDays: row.analytics_days, advancedSearch: row.advanced_search, extendedSearch: row.extended_search, campaigns: row.campaigns, maxTeamMembers: row.max_team_members })
      .toEqual(Object.fromEntries(Object.entries(app).filter(([k]) => k !== "priceEur")));
  }
});

describe("favorites", () => {
  it("free holds five, without duplicates, for brands only", async () => {
    const [b, c, demo] = await Promise.all([brand(), creator(), admin.from("creator_profiles").select("user_id").eq("is_demo", true).limit(6)]);
    const ids = ok(demo).map((d) => d.user_id);
    expect(ids.length, "run `npm run db:reset` to load the demo creators").toBe(6);
    const add = (creator_id: string) => b.db.from("favorites").insert({ brand_id: b.id, creator_id });
    for (const id of ids.slice(0, 5)) ok(await add(id));
    expect(code(await add(ids[5]!))).toBe("favorites_limit");
    ok(await b.db.from("favorites").delete().eq("creator_id", ids[0]!));
    expect((await add(ids[1]!)).error?.code).toBe("23505");
    ok(await admin.from("subscriptions").upsert({ user_id: b.id, plan: "pro", status: "active", source: "manual" }));
    ok(await add(ids[0]!)); ok(await add(ids[5]!));
    expect((await c.db.from("favorites").insert({ brand_id: c.id, creator_id: ids[0]! })).error).not.toBeNull();
    expect(ok(await c.db.from("favorites").select("*"))).toEqual([]);
  });
});

it("counts one profile view per visitor and day", async () => {
  const c = await creator();
  for (const v of ["a", "a", "b"]) ok(await admin.rpc("record_profile_view", { p_creator: c.id, p_visitor: v }));
  expect(ok(await c.db.rpc("creator_view_stats"))).toMatchObject({ last_30_days: 2 });
});
