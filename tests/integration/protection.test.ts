import { describe, expect, it } from "vitest";
import { admin, anonymous, code, creator, metadata, ok, PASSWORD, protect, secondStep, staff, ticket, uid, user, type Db } from "./helpers";

const register = (email: string, signup_ticket?: string, password = PASSWORD) =>
  anonymous().auth.signUp({ email, password, options: { data: { ...metadata("brand"), signup_ticket } } });
const address = () => `door-${uid()}@test.invalid`;

describe("registration goes through our server", () => {
  it("is refused without a ticket, or with one made for somebody else", async () => {
    const [mine, theirs] = [address(), address()];
    for (const t of [undefined, "", "guess", await ticket(theirs)]) {
      const { data, error } = await register(mine, t);
      expect(error).not.toBeNull();
      expect(data.user).toBeNull();
    }
  });
  it("uses a ticket once and leaves no trace of it in the account", async () => {
    const email = address(), pass = await ticket(email);
    const { data, error } = await register(email, pass);
    expect(error).toBeNull();
    expect(JSON.stringify((await admin.auth.admin.getUserById(data.user!.id)).data)).not.toContain(pass);
    await admin.auth.admin.deleteUser(data.user!.id);
    expect((await register(email, pass)).error).not.toBeNull();
  });
  it("replaces an account whose email was never confirmed, so nobody can lie in wait with their own password", async () => {
    const email = address();
    const waiting = (await register(email, await ticket(email), "Attacker-chose-31")).data.user!;
    const real = (await register(email, await ticket(email))).data.user!;
    expect(real.id).not.toBe(waiting.id);
    expect((await admin.auth.admin.getUserById(waiting.id)).data.user).toBeNull();
    ok(await admin.auth.admin.updateUserById(real.id, { email_confirm: true }));
    expect((await anonymous().auth.signInWithPassword({ email, password: "Attacker-chose-31" })).error?.code).toBe("invalid_credentials");
    expect((await anonymous().auth.signInWithPassword({ email, password: PASSWORD })).error).toBeNull();
    // Once confirmed, a new registration changes nothing.
    await register(email, await ticket(email), "Attacker-chose-31");
    expect((await anonymous().auth.signInWithPassword({ email, password: PASSWORD })).error).toBeNull();
    await admin.auth.admin.deleteUser(real.id);
  });
  it("keeps its tools away from members and visitors", async () => {
    const u = await user("brand");
    for (const db of [anonymous(), u.db]) {
      expect((await db.rpc("open_signup", { p_email: u.email })).error?.code).toBe("42501");
      expect((await db.rpc("save_recovery_codes", { p_user: u.id, p_hashes: ["x"] })).error?.code).toBe("42501");
      expect((await db.rpc("use_recovery_code", { p_user: u.id, p_hash: "x" })).error?.code).toBe("42501");
    }
    expect((await anonymous().rpc("my_sessions")).error?.code).toBe("42501");
  });
  it("refuses weak passwords even when the form is bypassed", async () => {
    const email = address();
    for (const weak of ["Short-1a", "alllowercase-77", "NoSymbolHere77"]) expect((await register(email, await ticket(email), weak)).error?.code).toBe("weak_password");
  });
});

describe("two-step verification", () => {
  it("opens nothing until the code is given", async () => {
    const c = await creator();
    const { factor, secret } = await protect(c);
    const half = anonymous();
    ok(await half.auth.signInWithPassword({ email: c.email, password: PASSWORD }));
    expect(code(await half.from("profiles").select("*"))).toBe("second_step_required");
    expect(code(await half.from("messages").select("*"))).toBe("second_step_required");
    expect(code(await half.from("creator_profiles").update({ bio: "Changed by a password thief, no doubt." }).eq("user_id", c.id))).toBe("second_step_required");
    expect(code(await half.rpc("list_conversations"))).toBe("second_step_required");
    expect((await half.auth.updateUser({ password: "Stolen-account-55" })).error).not.toBeNull();
    expect((await half.auth.mfa.unenroll({ factorId: factor })).error).not.toBeNull();
    expect((await half.auth.mfa.challengeAndVerify({ factorId: factor, code: "000000" })).error).not.toBeNull();
    await secondStep(half, factor, secret);
    expect(ok(await half.from("profiles").select("id"))).toEqual([{ id: c.id }]);
  });
  it("also silences live updates", async () => {
    const u = await user("brand");
    const { factor, secret } = await protect(u);
    const listen = async (db: Db) => {
      const heard: string[] = [];
      await db.realtime.setAuth((await db.auth.getSession()).data.session!.access_token);
      await new Promise<void>((ready, failed) => db.channel(`n-${uid()}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications" }, (e) => heard.push(e.new.type as string))
        .on("system", {}, (m: { status: string; message: string }) => (m.status === "ok" ? ready() : failed(new Error(m.message)))).subscribe());
      return heard;
    };
    const [half, full] = [anonymous(), anonymous()];
    for (const db of [half, full]) ok(await db.auth.signInWithPassword({ email: u.email, password: PASSWORD }));
    await secondStep(full, factor, secret);
    const [withoutCode, withCode] = await Promise.all([listen(half), listen(full)]);
    ok(await admin.from("notifications").insert({ user_id: u.id, type: "security_sign_in", data: {} }));
    await expect.poll(() => withCode, { timeout: 8000 }).toContain("security_sign_in");
    expect(withoutCode).toEqual([]);
    await Promise.all([half, full].map((db) => db.removeAllChannels()));
  });
  it("also protects stored files", async () => {
    const c = await creator();
    ok(await admin.storage.from("avatars").upload(`${c.id}/me.png`, new Blob(["x"], { type: "image/png" })));
    expect(ok(await c.db.storage.from("avatars").list(c.id))).toHaveLength(1);
    await protect(c);
    const half = anonymous();
    ok(await half.auth.signInWithPassword({ email: c.email, password: PASSWORD }));
    expect((await half.storage.from("avatars").list(c.id)).data ?? []).toEqual([]);
    await half.storage.from("avatars").remove([`${c.id}/me.png`]);
    expect(ok(await admin.storage.from("avatars").list(c.id))).toHaveLength(1);
    ok(await admin.storage.from("avatars").remove([`${c.id}/me.png`]));
  });
  it("accepts each recovery code once", async () => {
    const u = await user("brand");
    ok(await admin.rpc("save_recovery_codes", { p_user: u.id, p_hashes: ["one", "two"] }));
    const use = async (hash: string) => (await admin.rpc("use_recovery_code", { p_user: u.id, p_hash: hash })).data;
    expect([await use("one"), await use("one"), await use("three"), await use("two")]).toEqual([true, false, false, true]);
  });
  it("does not get in the way of deleting an account", async () => {
    const u = await user("brand");
    await protect(u);
    expect((await admin.auth.admin.deleteUser(u.id)).error).toBeNull();
    expect(ok(await admin.from("notifications").select("id").eq("user_id", u.id))).toEqual([]);
  });
});

describe("administration", () => {
  it("is closed to an administrator who signed in with a password only", async () => {
    const u = await user("brand"), other = await user("creator");
    ok(await admin.from("admin_users").insert({ user_id: u.id }));
    expect(code(await u.db.rpc("admin_overview"))).toBe("forbidden");
    expect(code(await u.db.rpc("admin_set_user_status", { p_user: other.id, p_status: "suspended", p_reason: "no" }))).toBe("forbidden");
    expect(ok(await u.db.from("profiles").select("id"))).toEqual([{ id: u.id }]);
    await protect(u);
    expect(code(await u.db.rpc("admin_overview"))).toBeNull();
    expect(ok(await u.db.from("profiles").select("id").eq("id", other.id))).toHaveLength(1);
  });
  it("still protects administrators from one another", async () => {
    const [a, b] = await Promise.all([staff(), staff()]);
    expect(code(await a.db.rpc("admin_set_user_status", { p_user: b.id, p_status: "suspended", p_reason: "no" }))).toBe("cannot_moderate_admin");
    expect(code(await a.db.rpc("admin_set_user_status", { p_user: a.id, p_status: "suspended", p_reason: "no" }))).toBe("cannot_moderate_admin");
  });
});

describe("sessions and notices", () => {
  it("a device that is signed out loses access at once", async () => {
    const u = await user("brand"), stranger = await user("brand"), phone = anonymous();
    ok(await phone.auth.signInWithPassword({ email: u.email, password: PASSWORD }));
    const sessions = ok(await u.db.rpc("my_sessions"));
    expect(sessions.map((s) => s.is_current)).toEqual([true, false]);
    ok(await stranger.db.rpc("end_session", { p_id: sessions[1]!.id }));
    expect(ok(await phone.from("profiles").select("id"))).toHaveLength(1); // not theirs to close
    ok(await u.db.rpc("end_session", { p_id: sessions[1]!.id }));
    expect(code(await phone.from("profiles").select("id"))).toBe("session_ended");
    expect(ok(await u.db.rpc("my_sessions"))).toHaveLength(1);
  });
  it("the owner is told about changes to the account, however they were made", async () => {
    const u = await user("brand");
    const { factor } = await protect(u);
    ok(await u.db.auth.updateUser({ password: "Another-horse-84" }));
    ok(await u.db.auth.mfa.unenroll({ factorId: factor }));
    const types = ok(await admin.from("notifications").select("type").eq("user_id", u.id).order("created_at")).map((n) => n.type);
    expect(types).toEqual(["security_two_step_on", "security_password", "security_two_step_off"]);
  });
  it("pictures reach storage only through our server", async () => {
    const c = await creator();
    expect((await c.db.storage.from("avatars").upload(`${c.id}/direct.png`, new Blob(["<script>"], { type: "image/png" }))).error).not.toBeNull();
  });
});
