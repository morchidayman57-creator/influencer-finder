import { readFileSync } from "node:fs";
import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import { storeImage } from "@/lib/uploads";
import { admin, anonymous, brand, code, creator, inDays, ok, uid, type Db, type User } from "./helpers";

/** What someone can try with the public key, without going through the site. */
const proposal = { campaign_name: "Spring", description: "Two videos about our new kayaks.", platform: "tiktok" as const, content_format: "video", budget: 900, currency: "EUR", deliverables: "Two videos", deadline: inDays(30) };
let owner: User, talent: User & { username: string }, outsider: User, request: string, conversation: string;

beforeAll(async () => {
  [owner, talent, outsider] = await Promise.all([brand("business"), creator(), brand()]);
  conversation = ok(await owner.db.rpc("start_conversation", { p_creator: talent.id, p_body: "Hello, a private question." }));
  request = ok(await owner.db.from("collaboration_requests").insert({ ...proposal, brand_id: owner.id, creator_id: talent.id }).select("id").single()).id;
  const campaign = ok(await owner.db.from("campaigns").insert({ brand_id: owner.id, name: "Secret launch", budget: 5000 }).select("id").single()).id;
  ok(await owner.db.from("campaign_creators").insert({ campaign_id: campaign, creator_id: talent.id }));
  ok(await owner.db.from("favorites").insert({ brand_id: owner.id, creator_id: talent.id }));
  ok(await owner.db.rpc("invite_team_member", { p_email: `team-${uid()}@test.invalid`, p_role: "viewer" }));
  ok(await talent.db.rpc("submit_report", { p_type: "brand_profile", p_target: owner.id, p_reason: "spam" }));
  ok(await admin.from("support_requests").insert({ name: "Sam", email: "sam@test.invalid", topic: "general", message: "A private request for help.", user_id: owner.id }));
});

describe("everyone sees only their own data", () => {
  const tables = [...readFileSync("src/types/database.ts", "utf8").split("Views: {")[0]!.matchAll(/"(\w+)": \{\s+Row: \{/g)].map((m) => m[1]!);
  const open = ["categories", "eligibility_rules", "plan_limits", "creator_profiles", "creator_categories", "social_accounts", "portfolio_items"];
  const rows = async (db: Db, table: string) => {
    const { data, error } = await db.from(table as "profiles").select("*");
    if (error) expect(error.code, `${table}: ${error.message}`).toBe("42501");
    return (data ?? []) as Record<string, unknown>[];
  };
  it("a visitor reads nothing but public profiles and lists", async () => {
    expect(tables.length).toBeGreaterThanOrEqual(29);
    for (const table of tables.filter((t) => !open.includes(t))) expect(await rows(anonymous(), table), table).toEqual([]);
    for (const c of await rows(anonymous(), "creator_profiles")) expect(c.is_visible).toBe(true);
  });
  it("another member reads nothing that belongs to the others", async () => {
    for (const table of tables.filter((t) => !open.includes(t))) {
      const text = JSON.stringify(await rows(outsider.db, table));
      for (const secret of [owner.id, owner.email, talent.id, talent.email, request, conversation, "Secret launch"]) expect(text, table).not.toContain(secret);
    }
  });
  it("another member changes and deletes nothing", async () => {
    const state = async () => JSON.stringify(await Promise.all([
      admin.from("messages").select("id, body").eq("conversation_id", conversation).order("id"), admin.from("campaigns").select("id, name").eq("brand_id", owner.id),
      admin.from("favorites").select("creator_id").eq("brand_id", owner.id), admin.from("brand_team_members").select("id").eq("brand_id", owner.id),
      admin.from("notifications").select("id").eq("user_id", talent.id).order("id"), admin.from("creator_profiles").select("bio").eq("user_id", talent.id),
    ].map(async (q) => ok(await q))));
    const before = await state();
    for (const secret of ["Secret launch", talent.id, "Hello, a private question."]) expect(before).toContain(secret);
    const attempts = [
      outsider.db.from("messages").delete().eq("conversation_id", conversation), outsider.db.from("campaigns").update({ name: "Taken" }).eq("brand_id", owner.id),
      outsider.db.from("favorites").delete().eq("brand_id", owner.id), outsider.db.from("brand_team_members").delete().eq("brand_id", owner.id),
      outsider.db.from("messages").insert({ conversation_id: conversation, sender_id: owner.id, body: "Forged" }), outsider.db.from("notifications").delete().eq("user_id", talent.id),
      outsider.db.from("creator_profiles").update({ bio: "Defaced by somebody else, sorry." }).eq("user_id", talent.id),
    ];
    for (const attempt of attempts) expect((await attempt.select()).data ?? []).toEqual([]);
    expect(await state()).toBe(before);
  });
});

describe("prices", () => {
  it("nobody rewrites the amount of a proposal, before or after the agreement", async () => {
    const amount = async () => ok(await admin.from("collaboration_requests").select("budget").eq("id", request).single()).budget;
    for (const u of [talent, owner, outsider]) expect((await u.db.from("collaboration_requests").update({ budget: 1 }).eq("id", request)).error?.code).toBe("42501");
    const change = { p_request: request, p_description: proposal.description, p_budget: 1, p_currency: "EUR", p_deliverables: "Two videos", p_deadline: proposal.deadline };
    for (const u of [talent, outsider]) expect(code(await u.db.rpc("revise_collaboration", change))).not.toBeNull();
    const seen = ok(await talent.db.from("collaboration_requests").select("updated_at").eq("id", request).single()).updated_at;
    ok(await talent.db.rpc("respond_to_collaboration", { p_request: request, p_action: "accept", p_seen: seen }));
    expect(code(await owner.db.rpc("revise_collaboration", change))).toBe("invalid_transition");
    expect(await amount()).toBe(900);
  });
  it("nobody gives themselves a paid plan or changes what a plan allows", async () => {
    for (const db of [outsider.db, anonymous()]) {
      expect((await db.from("subscriptions").update({ plan: "business" }).eq("user_id", outsider.id)).error?.code).toBe("42501");
      expect((await db.from("subscriptions").insert({ user_id: outsider.id, plan: "business", status: "active", source: "stripe" })).error?.code).toBe("42501");
      expect((await db.from("plan_limits").update({ max_favorites: 9999 }).eq("plan", "free")).error?.code).toBe("42501");
      expect(code(await db.rpc("admin_set_manual_plan", { p_user: outsider.id, p_plan: "business" }))).not.toBeNull();
    }
    expect(ok(await admin.from("subscriptions").select("plan").eq("user_id", outsider.id))[0]?.plan ?? "free").toBe("free");
  });
});

describe("SQL injection", () => {
  const payloads = ["' OR '1'='1", "'; drop table public.profiles; --", "%' union select id, email from auth.users --", "\\'; select pg_sleep(5); --", "') or true --", "$$; delete from public.messages; $$"];
  it("is treated as text to search for", async () => {
    for (const p of payloads) {
      const start = Date.now();
      for (const args of [{ p_query: p }, { p_country: p }, { p_language: p }, { p_category: p }]) expect(ok(await anonymous().rpc("search_creators", args)), JSON.stringify(args)).toEqual([]);
      ok(await anonymous().rpc("search_creators", { p_sort: p, p_currency: p }));
      expect(Date.now() - start).toBeLessThan(4000);
    }
    expect(ok(await admin.from("profiles").select("id").eq("id", owner.id))).toHaveLength(1);
  });
  it("does not widen what a filter returns", async () => {
    for (const p of [`${talent.id},id.neq.x`, `${talent.id}) or true`, "*"]) expect((await outsider.db.from("messages").select("*").eq("conversation_id", p)).data ?? []).toEqual([]);
  });
});

describe("fields have limits even without the forms", () => {
  const refused = async (query: PromiseLike<{ error: { code: string; message: string } | null }>) => expect(["23514", "P0001"]).toContain((await query).error?.code);
  it("messages cannot carry megabytes of padding", async () => {
    await refused(owner.db.from("messages").insert({ conversation_id: conversation, sender_id: owner.id, body: `a${" ".repeat(100_000)}` }));
  });
  it("lists hold a few codes and nothing else", async () => {
    const me = () => talent.db.from("creator_profiles"), b = () => owner.db.from("brand_profiles"), c = () => owner.db.from("campaigns");
    for (const languages of [["a".repeat(100_000)], ["<script>"], [Array(100).fill("fr").join(",")]]) await refused(me().update({ languages }).eq("user_id", talent.id));
    for (const target_countries of [Array(5000).fill("FR"), ["a".repeat(100_000)], ["javascript:alert(1)"]]) await refused(c().update({ target_countries }).eq("brand_id", owner.id));
    await refused(c().update({ platforms: Array(5000).fill("tiktok") }).eq("brand_id", owner.id));
    await refused(b().update({ preferred_platforms: Array(5000).fill("tiktok") }).eq("user_id", owner.id));
    await refused(b().update({ contact_email: "<script>alert(1)</script>" }).eq("user_id", owner.id));
    ok(await me().update({ languages: ["fr", "en", "yo"] }).eq("user_id", talent.id));
    ok(await c().update({ target_countries: ["FR", "MA"], platforms: ["tiktok", "youtube"] }).eq("brand_id", owner.id));
  });
  it("names cannot be disguised with invisible characters", async () => {
    for (const display_name of ["Nike\u202Eexe.gpj", "Nike\u0007", "Nike\u2066"]) await refused(talent.db.from("creator_profiles").update({ display_name }).eq("user_id", talent.id));
    for (const display_name of ["Zoé & Cie 🎬", "محمد الأمين", "山田 花子", "D'Artagnan-Łuk"]) ok(await talent.db.from("creator_profiles").update({ display_name }).eq("user_id", talent.id));
  });
  it("a link shown as TikTok, Instagram or YouTube leads there", async () => {
    const set = (platform: "tiktok" | "instagram" | "youtube", url: string) => talent.db.from("social_accounts").update({ platform, url }).eq("creator_id", talent.id);
    for (const url of ["https://evil.example/login", "https://www.tiktok.com@evil.example/", "https://evil.example\\.tiktok.com/", "https://tiktok.com.evil.example/", "https://eviltiktok.com/", "https://www.instagram.com/x/"])
      expect(code(await set("tiktok", url)), url).toBe("social_url_invalid");
    ok(await set("instagram", "https://www.instagram.com/someone/"));
    ok(await set("youtube", "https://youtu.be/abc"));
    ok(await set("tiktok", "https://www.tiktok.com/@someone?lang=fr"));
  });
});

describe("booby-trapped files", () => {
  const file = (bytes: Uint8Array | string) => new File([bytes as BlobPart], "holiday.png", { type: "image/png" });
  const picture = (width: number, height = width) => sharp({ create: { width, height, channels: 3, background: "#8040c0" } });
  it.each([
    ["a web page", "<!doctype html><script>alert(document.cookie)</script>"],
    ["an SVG with a script", '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'],
    ["a program", `MZ${"\0".repeat(200)}`],
    ["a PDF", "%PDF-1.7\n1 0 obj<</OpenAction 2 0 R>>"],
    ["a page that starts like a PNG", Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), Buffer.from("<script>alert(1)</script>".repeat(50))])],
  ])("%s named .png is refused", async (_, bytes) => expect(await storeImage("avatars", talent.id, file(bytes))).toEqual({ error: "file_type" }));
  it("a picture that unpacks to an enormous size, or weighs too much, is refused", async () => {
    const bomb = await picture(7000).png().toBuffer();
    expect(bomb.length).toBeLessThan(4 * 1024 * 1024);
    expect(await storeImage("avatars", talent.id, file(bomb))).toEqual({ error: "file_type" });
    expect(await storeImage("avatars", talent.id, file(new Uint8Array(4 * 1024 * 1024 + 1)))).toEqual({ error: "file_too_large" });
  });
  it("whatever hides inside a real picture is gone once stored, location included", async () => {
    const trap = "<script>alert('hidden')</script><?php system($_GET['c']); ?>";
    const real = await picture(400).withExif({ IFD0: { Artist: trap, Copyright: "GPS 48.8566 2.3522" } }).jpeg().toBuffer();
    const carrier = Buffer.concat([real, Buffer.from(trap)]);
    expect(carrier.toString("latin1")).toContain("<script>");
    const { path, error } = await storeImage("avatars", talent.id, file(carrier));
    expect(error).toBeUndefined();
    const stored = Buffer.from(await (ok(await admin.storage.from("avatars").download(path!)) as Blob).arrayBuffer());
    expect((await sharp(stored).metadata()).format).toBe("webp");
    for (const hidden of ["script", "system(", "48.8566"]) expect(stored.toString("latin1")).not.toContain(hidden);
    await admin.storage.from("avatars").remove([path!]);
  });
});
