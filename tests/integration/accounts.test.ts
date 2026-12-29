import { describe, expect, it } from "vitest";
import { admin, anonymous, brand, code, creator, metadata, ok, PASSWORD, ticket, uid, user } from "./helpers";

const signUp = async (data: object) => {
  const email = `new-${uid()}@test.invalid`;
  return anonymous().auth.signUp({ email, password: PASSWORD, options: { data: { ...data, signup_ticket: await ticket(email) } } });
};

describe("registration", () => {
  it("needs a confirmed email before the first login", async () => {
    const email = `new-${uid()}@test.invalid`;
    const db = anonymous();
    const { data, error } = await db.auth.signUp({ email, password: PASSWORD, options: { data: { ...metadata("creator"), signup_ticket: await ticket(email) } } });
    expect(error).toBeNull();
    expect(data.session).toBeNull();
    expect((await db.auth.signInWithPassword({ email, password: PASSWORD })).error?.code).toBe("email_not_confirmed");
    expect(JSON.stringify((await admin.auth.admin.getUserById(data.user!.id)).data)).not.toContain("1990-01-01");
    await admin.auth.admin.deleteUser(data.user!.id);
  });
  it("creates the right profile and hides the birth date from the session", async () => {
    const u = await user("creator", { country: "KE", locale: "fr" });
    expect(ok(await u.db.from("profiles").select("account_type, country, preferred_locale, date_of_birth").single())).toEqual({ account_type: "creator", country: "KE", preferred_locale: "fr", date_of_birth: "1990-01-01" });
    expect(ok(await u.db.from("creator_profiles").select("user_id, is_published").eq("user_id", u.id).single())).toEqual({ user_id: u.id, is_published: false });
    const { data } = await u.db.auth.getUser();
    expect(JSON.stringify(data.user)).not.toContain("1990-01-01");
  });
  it.each([
    ["admin account type", { account_type: "admin" }], ["missing terms", { terms_accepted: "false" }],
    ["under 18", { date_of_birth: `${new Date().getUTCFullYear() - 17}-01-01` }],
    ["under the local age", { country: "EG", date_of_birth: `${new Date().getUTCFullYear() - 20}-01-01` }], ["bad birth date", { date_of_birth: "soon" }],
  ])("refuses %s even when the form is bypassed", async (_, over) => {
    const { data, error } = await signUp({ ...metadata("creator"), ...over });
    expect(error).not.toBeNull();
    expect(data.user).toBeNull();
  });
  it("rejects a wrong password", async () => {
    const u = await user("brand");
    expect((await anonymous().auth.signInWithPassword({ email: u.email, password: "wrong-password-1" })).error?.code).toBe("invalid_credentials");
  });
});

describe("private data", () => {
  it("visitors and other members cannot read accounts", async () => {
    const [a, b] = await Promise.all([user("creator"), user("brand")]);
    expect((await anonymous().from("profiles").select("*")).data ?? []).toEqual([]);
    expect(ok(await b.db.from("profiles").select("*").eq("id", a.id))).toEqual([]);
    expect(ok(await b.db.from("subscriptions").select("*").neq("user_id", b.id))).toEqual([]);
    expect(ok(await b.db.from("admin_users").select("*"))).toEqual([]);
  });
  it("nobody can promote themselves, change status, type, birth date or plan", async () => {
    const u = await user("brand");
    expect((await u.db.from("admin_users").insert({ user_id: u.id })).error?.code).toBe("42501");
    for (const change of [{ status: "active" }, { account_type: "creator" }, { date_of_birth: "1980-01-01" }]) expect((await u.db.from("profiles").update(change as never).eq("id", u.id)).error?.code).toBe("42501");
    expect((await u.db.from("subscriptions").insert({ user_id: u.id, plan: "business", status: "active" })).error).not.toBeNull();
    expect((await u.db.from("subscriptions").update({ plan: "business", status: "active" }).eq("user_id", u.id)).error?.code).toBe("42501");
  });
  it("one member cannot edit another", async () => {
    const [a, b] = await Promise.all([creator(), user("creator")]);
    expect(ok(await b.db.from("creator_profiles").update({ bio: "Hacked by someone else entirely." }).eq("user_id", a.id).select())).toEqual([]);
    expect(ok(await b.db.from("social_accounts").delete().eq("creator_id", a.id).select())).toEqual([]);
    expect((await b.db.from("social_accounts").insert({ creator_id: a.id, platform: "tiktok", handle: "x", url: "https://example.com" })).error).not.toBeNull();
    expect((await b.db.storage.from("avatars").upload(`${a.id}/x.png`, new Blob(["x"], { type: "image/png" }))).error).not.toBeNull();
  });
  it("tokens, webhooks and rate limits are out of reach", async () => {
    const u = await user("creator");
    for (const table of ["social_connections", "stripe_events", "rate_limits", "profile_views"] as const) expect((await u.db.from(table).select("*")).error?.code).toBe("42501");
    expect((await u.db.rpc("consume_rate_limit", { p_key: "x", p_max: 1, p_window_seconds: 1 })).error?.code).toBe("42501");
    expect((await u.db.rpc("record_profile_view", { p_creator: u.id, p_visitor: "x" })).error?.code).toBe("42501");
  });
  it("a company profile is visible only after contact", async () => {
    const [b, c, other] = await Promise.all([brand(), creator(), creator()]);
    expect(ok(await c.db.from("brand_profiles").select("user_id").eq("user_id", b.id))).toEqual([]);
    ok(await b.db.rpc("start_conversation", { p_creator: c.id, p_body: "Hello!" }));
    expect(ok(await c.db.from("brand_profiles").select("user_id").eq("user_id", b.id))).toHaveLength(1);
    expect(ok(await other.db.from("brand_profiles").select("user_id").eq("user_id", b.id))).toEqual([]);
  });
});

describe("creator profile", () => {
  it("cannot be published until it is complete", async () => {
    const u = await user("creator");
    expect(code(await u.db.from("creator_profiles").update({ is_published: true }).eq("user_id", u.id))).toBe("profile_incomplete");
  });
  it("is public once published, and gone when unpublished", async () => {
    const c = await creator();
    const read = async () => ok(await anonymous().from("creator_profiles").select("username, social_accounts(handle)").eq("username", c.username));
    expect(await read()).toHaveLength(1);
    ok(await c.db.from("creator_profiles").update({ is_published: false }).eq("user_id", c.id));
    expect(await read()).toEqual([]);
    expect(ok(await anonymous().from("social_accounts").select("id").eq("creator_id", c.id))).toEqual([]);
  });
  it("keeps usernames unique and reserves some", async () => {
    const [a, b] = await Promise.all([creator(), user("creator")]);
    expect((await b.db.from("creator_profiles").update({ username: a.username }).eq("user_id", b.id)).error?.code).toBe("23505");
    expect(code(await b.db.from("creator_profiles").update({ username: "admin" }).eq("user_id", b.id))).toBe("username_reserved");
  });
  it("numbers typed by hand can never look verified", async () => {
    const c = await creator();
    const { data: account } = await c.db.from("social_accounts").select("id, verification_status").eq("creator_id", c.id).single();
    expect(account!.verification_status).toBe("self_reported");
    expect((await c.db.from("social_accounts").update({ verification_status: "verified" }).eq("id", account!.id)).error?.code).toBe("42501");
    // Verified by the server, then edited by hand: the badge goes.
    ok(await admin.from("social_accounts").update({ verification_status: "verified", external_id: uid(), last_synced_at: new Date().toISOString() }).eq("id", account!.id));
    ok(await admin.from("social_connections").insert({ social_account_id: account!.id, access_token_enc: "x" }));
    ok(await c.db.from("social_accounts").update({ followers: 9_999_999 }).eq("id", account!.id));
    expect(ok(await c.db.from("social_accounts").select("verification_status, last_synced_at, external_id").eq("id", account!.id).single())).toEqual({ verification_status: "self_reported", last_synced_at: null, external_id: null });
    expect(ok(await admin.from("social_connections").select("*").eq("social_account_id", account!.id))).toEqual([]);
  });
});
