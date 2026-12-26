import { describe, expect, it } from "vitest";
import { admin, brand, code, creator, inDays, ok, proposal, user, type Db, type User } from "./helpers";

describe("messaging", () => {
  it("is private to its two participants and tracks unread messages", async () => {
    const [b, c, other] = await Promise.all([brand(), creator(), brand()]);
    const id = ok(await b.db.rpc("start_conversation", { p_creator: c.id, p_body: "Hello, we like your work." }))!;
    expect(ok(await b.db.rpc("start_conversation", { p_creator: c.id, p_body: "One more thing." }))).toBe(id);
    expect(ok(await c.db.rpc("unread_message_count"))).toBe(2);
    expect(ok(await b.db.rpc("unread_message_count"))).toBe(0);
    const list = ok(await c.db.rpc("list_conversations"));
    expect(list).toHaveLength(1);
    ok(await c.db.rpc("mark_conversation_read", { p_conversation: id }));
    expect(ok(await c.db.rpc("unread_message_count"))).toBe(0);
    ok(await c.db.from("messages").insert({ conversation_id: id, sender_id: c.id, body: "Thanks!" }));
    expect(ok(await b.db.rpc("unread_message_count"))).toBe(1);

    expect(ok(await other.db.from("messages").select("*").eq("conversation_id", id))).toEqual([]);
    expect(ok(await other.db.from("conversations").select("*").eq("id", id))).toEqual([]);
    expect((await other.db.from("messages").insert({ conversation_id: id, sender_id: other.id, body: "Let me in" })).error).not.toBeNull();
    expect((await b.db.from("messages").insert({ conversation_id: id, sender_id: c.id, body: "Forged" })).error).not.toBeNull();
    expect((await b.db.from("messages").update({ body: "Edited" } as never).eq("conversation_id", id)).error?.code).toBe("42501");
  });

  it("delivers new messages in real time to participants only", async () => {
    const [b, c, other] = await Promise.all([brand(), creator(), creator()]);
    const id = ok(await b.db.rpc("start_conversation", { p_creator: c.id, p_body: "First message" }))!;
    const seen: Record<string, string[]> = { c: [], other: [] };
    const listen = (u: User, key: string) => new Promise<void>((resolve, reject) => {
      u.db.channel(`t-${key}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (e) => seen[key]!.push(e.new.body as string))
        .on("system", {}, (m) => { if (m.status === "ok") resolve(); else reject(new Error(m.message)); }).subscribe();
    });
    await Promise.all([listen(c, "c"), listen(other, "other")]);
    ok(await b.db.from("messages").insert({ conversation_id: id, sender_id: b.id, body: "Live message" }));
    await expect.poll(() => seen.c, { timeout: 8000 }).toContain("Live message");
    expect(seen.other).toEqual([]);
    await Promise.all([c.db.removeAllChannels(), other.db.removeAllChannels()]);
  });

  it("can be blocked, and only the person who blocked can undo it", async () => {
    const [b, c] = await Promise.all([brand(), creator()]);
    const id = ok(await b.db.rpc("start_conversation", { p_creator: c.id, p_body: "Hello there" }))!;
    ok(await c.db.rpc("set_conversation_blocked", { p_conversation: id, p_blocked: true }));
    const send = () => b.db.from("messages").insert({ conversation_id: id, sender_id: b.id, body: "Hello again" });
    expect(code(await send())).toBe("conversation_blocked");
    await b.db.rpc("set_conversation_blocked", { p_conversation: id, p_blocked: false });
    expect(code(await send())).toBe("conversation_blocked");
    ok(await c.db.rpc("set_conversation_blocked", { p_conversation: id, p_blocked: false }));
    ok(await send());
  });

  it("limits speed, daily volume, new conversations and copy-paste", async () => {
    const [b, slow, c, demo] = await Promise.all([brand(), brand(), creator(), admin.from("creator_profiles").select("user_id").eq("is_demo", true).limit(6)]);
    const targets = ok(demo).map((d) => d.user_id);
    const text = "Hi! We would love to work with you.";
    for (const p of targets.slice(0, 3)) ok(await b.db.rpc("start_conversation", { p_creator: p, p_body: text }));
    expect(code(await b.db.rpc("start_conversation", { p_creator: targets[3]!, p_body: text }))).toBe("duplicate_message");
    for (const p of targets.slice(3, 5)) ok(await b.db.rpc("start_conversation", { p_creator: p, p_body: `Personal note ${p}` }));
    expect(code(await b.db.rpc("start_conversation", { p_creator: targets[5]!, p_body: "Another personal note" }))).toBe("conversations_limit");

    const id = ok(await slow.db.rpc("start_conversation", { p_creator: c.id, p_body: "m0" }))!;
    const send = (n: number) => slow.db.from("messages").insert({ conversation_id: id, sender_id: slow.id, body: `m${n}` });
    for (let i = 1; i < 12; i++) ok(await send(i));
    expect(code(await send(12))).toBe("rate_limited");
    const anHourAgo = () => admin.from("messages").update({ created_at: new Date(Date.now() - 3_600_000).toISOString() }).eq("sender_id", slow.id);
    ok(await anHourAgo());
    for (let i = 12; i < 20; i++) ok(await send(i));
    ok(await anHourAgo());
    expect(code(await send(20))).toBe("messages_limit");
  });

  it("respects who the creator accepts, and what a brand must fill in first", async () => {
    const [b, c, empty] = await Promise.all([brand(), creator(), user("brand")]);
    expect(code(await empty.db.rpc("start_conversation", { p_creator: c.id, p_body: "Hello" }))).toBe("brand_profile_incomplete");
    expect(code(await c.db.rpc("start_conversation", { p_creator: c.id, p_body: "Hello" }))).toBe("brands_only");
    ok(await c.db.from("creator_profiles").update({ contact_preference: "proposals_only" }).eq("user_id", c.id));
    expect(code(await b.db.rpc("start_conversation", { p_creator: c.id, p_body: "Hello" }))).toBe("creator_unavailable");
    ok(await b.db.from("collaboration_requests").insert(proposal(b, c)));
    ok(await c.db.from("creator_profiles").update({ contact_preference: "closed" }).eq("user_id", c.id));
    expect(code(await b.db.from("collaboration_requests").insert(proposal(b, c)))).toBe("creator_unavailable");
  });
});

describe("collaborations", () => {
  const send = async (b: User, c: User, over = {}) => ok(await b.db.from("collaboration_requests").insert(proposal(b, c, over)).select("id").single()).id;
  const version = async (id: string) => ok(await admin.from("collaboration_requests").select("updated_at").eq("id", id).single()).updated_at;
  const act = async (db: Db, id: string, action: string, note?: string) => db.rpc("respond_to_collaboration", { p_request: id, p_action: action, p_seen: await version(id), p_note: note });
  const revise = (db: Db, id: string, budget: number) => db.rpc("revise_collaboration", { p_request: id, p_description: "One honest video about our boots.", p_budget: budget, p_currency: "EUR", p_deliverables: "1 video, 1 story", p_deadline: inDays(30), p_note: "Better budget" });

  it("goes from proposal to negotiation, agreement, completion and reviews, keeping its history", async () => {
    const [b, c] = await Promise.all([brand(), creator()]);
    const id = await send(b, c);
    expect(code(await act(c.db, id, "request_changes"))).toBe("note_required");
    expect(ok(await act(c.db, id, "request_changes", "Budget is low"))).toBe("negotiation");
    expect(code(await act(c.db, id, "accept"))).toBe("invalid_transition");
    ok(await revise(b.db, id, 800));
    expect(ok(await act(c.db, id, "accept"))).toBe("accepted");
    expect(code(await revise(b.db, id, 1))).toBe("invalid_transition");
    const review = (u: User, rating = 5) => u.db.from("reviews").insert({ request_id: id, reviewer_id: u.id, reviewee_id: u.id, rating, comment: "Great work" });
    expect(code(await review(b))).toBe("review_not_allowed");
    expect(ok(await act(b.db, id, "complete"))).toBe("completed");
    ok(await review(b, 4)); ok(await review(c));
    expect((await review(b)).error).not.toBeNull();
    expect(ok(await admin.rpc("creator_reviews", { p_creator: c.id }))).toMatchObject([{ rating: 4 }]);

    const events = ok(await c.db.from("collaboration_events").select("to_status, terms").eq("request_id", id).order("created_at"));
    expect(events.map((e) => e.to_status)).toEqual(["pending", "negotiation", "pending", "accepted", "completed"]);
    expect(events.map((e) => (e.terms as { budget: number }).budget)).toEqual([500, 500, 800, 800, 800]);
    const types = async (u: User) => ok(await u.db.from("notifications").select("type").order("created_at")).map((n) => n.type);
    expect(await types(c)).toEqual(["collaboration_received", "collaboration_revised", "collaboration_completed", "review_received"]);
    expect(await types(b)).toEqual(["collaboration_negotiation", "collaboration_accepted", "review_received"]);
  });

  it("does not let anyone accept terms that changed while they were reading", async () => {
    const [b, c] = await Promise.all([brand(), creator()]);
    const id = await send(b, c);
    const seen = await version(id);
    ok(await revise(b.db, id, 5));
    expect(code(await c.db.rpc("respond_to_collaboration", { p_request: id, p_action: "accept", p_seen: seen }))).toBe("invalid_transition");
    expect(ok(await c.db.from("collaboration_requests").select("status").eq("id", id).single()).status).toBe("pending");
  });

  it("allows only the right side to act", async () => {
    const [b, c, other] = await Promise.all([brand(), creator(), creator()]);
    const id = await send(b, c);
    expect(code(await act(b.db, id, "accept"))).toBe("invalid_transition");
    expect(code(await act(c.db, id, "cancel"))).toBe("invalid_transition");
    expect(code(await act(other.db, id, "accept"))).toBe("not_found");
    expect(ok(await other.db.from("collaboration_requests").select("*").eq("id", id))).toEqual([]);
    expect((await c.db.from("collaboration_requests").update({ status: "accepted", budget: 99999 } as never).eq("id", id)).error?.code).toBe("42501");
    expect((await c.db.from("collaboration_requests").insert(proposal(b, c))).error).not.toBeNull();
    expect(ok(await act(b.db, id, "cancel"))).toBe("cancelled");
    expect(ok(await act(c.db, await send(b, c), "reject", "Not a fit"))).toBe("rejected");
  });
});

describe("campaigns and team", () => {
  it("needs the Business plan, and stays private to the brand and its team", async () => {
    const [b, free, c, colleague] = await Promise.all([brand("business"), brand("pro"), creator(), brand()]);
    const make = (u: User) => u.db.from("campaigns").insert({ brand_id: u.id, name: "Summer", budget: 2000, status: "active" }).select("id").single();
    expect(code(await make(free))).toBe("business_plan_required");
    const id = ok(await make(b)).id;
    ok(await b.db.from("campaign_creators").insert({ campaign_id: id, creator_id: c.id }));
    ok(await b.db.from("collaboration_requests").insert(proposal(b, c, { campaign_id: id })));
    expect((await colleague.db.from("collaboration_requests").insert(proposal(colleague, c, { campaign_id: id }))).error).not.toBeNull();
    const visible = async (u: User) => ok(await u.db.from("campaigns").select("id").eq("id", id)).length;
    expect([await visible(colleague), await visible(c)]).toEqual([0, 0]);

    expect(code(await free.db.rpc("invite_team_member", { p_email: colleague.email, p_role: "viewer" }))).toBe("business_plan_required");
    ok(await b.db.rpc("invite_team_member", { p_email: colleague.email, p_role: "viewer" }));
    const invitation = ok(await colleague.db.from("brand_team_members").select("id").eq("brand_id", b.id).single()).id;
    expect(code(await free.db.rpc("accept_team_invitation", { p_id: invitation }))).toBe("not_found");
    ok(await colleague.db.rpc("accept_team_invitation", { p_id: invitation }));
    expect(await visible(colleague)).toBe(1);
    const rename = () => colleague.db.from("campaigns").update({ name: "Renamed" }).eq("id", id).select("id");
    expect(ok(await rename())).toEqual([]);
    expect((await colleague.db.from("brand_team_members").update({ role: "editor" }).eq("id", invitation).select()).data ?? []).toEqual([]);
    ok(await b.db.from("brand_team_members").update({ role: "editor" }).eq("id", invitation));
    expect(ok(await rename())).toHaveLength(1);

    // After a downgrade the campaign can only be archived.
    ok(await admin.from("subscriptions").update({ status: "canceled", source: "stripe" }).eq("user_id", b.id));
    expect(code(await b.db.from("campaigns").update({ name: "Again" }).eq("id", id))).toBe("business_plan_required");
    ok(await b.db.from("campaigns").update({ status: "archived" }).eq("id", id));
  });
});
