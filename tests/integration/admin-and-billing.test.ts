import Stripe from "stripe";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { effectivePlan } from "@/lib/plans";
import { admin, anonymous, brand, code, creator, ok, uid, user, type User } from "./helpers";

describe("administration", () => {
  let staff: User;
  beforeAll(async () => { staff = await user("brand"); ok(await admin.from("admin_users").insert({ user_id: staff.id })); });

  it("is closed to everyone else", async () => {
    const [b, c] = await Promise.all([brand(), creator()]);
    for (const db of [b.db, c.db, anonymous()]) {
      for (const result of [await db.rpc("admin_overview"), await db.rpc("admin_list_users"), await db.rpc("admin_set_user_status", { p_user: b.id, p_status: "active", p_reason: "x" }), await db.rpc("admin_set_manual_plan", { p_user: b.id, p_plan: "business" })]) {
        expect(result.error).not.toBeNull();
      }
      expect((await db.from("audit_logs").select("*")).data ?? []).toEqual([]);
      expect((await db.from("reports").select("*")).data ?? []).toEqual([]);
    }
  });

  it("suspends: the profile disappears, writing stops, and the action is logged", async () => {
    const [b, c] = await Promise.all([brand(), creator()]);
    const id = ok(await b.db.rpc("start_conversation", { p_creator: c.id, p_body: "Hello there" }))!;
    expect(code(await staff.db.rpc("admin_set_user_status", { p_user: c.id, p_status: "suspended", p_reason: "" }))).toBe("reason_required");
    ok(await staff.db.rpc("admin_set_user_status", { p_user: c.id, p_status: "suspended", p_reason: "Fake numbers" }));
    expect(ok(await anonymous().from("creator_profiles").select("user_id").eq("user_id", c.id))).toEqual([]);
    expect((await c.db.from("messages").insert({ conversation_id: id, sender_id: c.id, body: "Still here" })).error).not.toBeNull();
    expect(code(await b.db.from("messages").insert({ conversation_id: id, sender_id: b.id, body: "Hello?" }))).toBe("recipient_unavailable");
    expect(ok(await staff.db.from("audit_logs").select("action, actor_id, metadata").eq("target_id", c.id))).toMatchObject([{ actor_id: staff.id, metadata: { reason: "Fake numbers" } }]);
    ok(await staff.db.rpc("admin_set_user_status", { p_user: c.id, p_status: "active", p_reason: "Resolved" }));
    expect(ok(await anonymous().from("creator_profiles").select("user_id").eq("user_id", c.id))).toHaveLength(1);
  });

  it("cannot be used against administrators, or to alter the log", async () => {
    expect(code(await staff.db.rpc("admin_set_user_status", { p_user: staff.id, p_status: "suspended", p_reason: "Oops" }))).toBe("cannot_moderate_admin");
    expect((await staff.db.from("audit_logs").delete().neq("id", 0)).error?.code).toBe("42501");
  });

  it("handles reports without opening the private conversation", async () => {
    const [b, c, other] = await Promise.all([brand(), creator(), creator()]);
    const id = ok(await b.db.rpc("start_conversation", { p_creator: c.id, p_body: "Send me your password" }))!;
    const message = ok(await c.db.from("messages").select("id").eq("conversation_id", id).single()).id;
    expect(code(await other.db.rpc("submit_report", { p_type: "message", p_target: message, p_reason: "scam" }))).toBe("not_found");
    ok(await c.db.rpc("submit_report", { p_type: "message", p_target: message, p_reason: "scam", p_details: "Phishing" }));
    const report = ok(await staff.db.from("reports").select("*").eq("target_id", message).single());
    expect(report).toMatchObject({ evidence: "Send me your password", reported_user_id: b.id, status: "open" });
    expect(ok(await staff.db.from("messages").select("*").eq("conversation_id", id))).toEqual([]);
    ok(await staff.db.rpc("admin_update_report", { p_report: report.id, p_status: "resolved", p_note: "Warned" }));
    expect(ok(await c.db.from("notifications").select("type"))).toContainEqual({ type: "report_closed" });
  });

  it("hides a profile and grants a plan", async () => {
    const c = await creator();
    ok(await staff.db.rpc("admin_set_creator_moderation", { p_user: c.id, p_status: "hidden", p_reason: "Impersonation" }));
    expect(ok(await anonymous().from("creator_profiles").select("user_id").eq("user_id", c.id))).toEqual([]);
    ok(await staff.db.rpc("admin_set_manual_plan", { p_user: c.id, p_plan: "pro" }));
    expect(ok(await c.db.from("subscriptions").select("plan, source, status").single())).toEqual({ plan: "pro", source: "manual", status: "active" });
  });
});

// Real signature checks and database writes with hand-made events. No call reaches Stripe.
describe("Stripe webhook", () => {
  const secret = "whsec_test_only";
  const stripe = new Stripe("sk_test_not_a_real_key");
  let post: (r: Request) => Promise<Response>;
  beforeAll(async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_not_a_real_key"); vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
    vi.stubEnv("STRIPE_PRICE_PRO", "price_pro"); vi.stubEnv("STRIPE_PRICE_BUSINESS", "price_business");
    vi.spyOn(console, "error").mockImplementation(() => {});
    post = (await import("@/app/api/stripe/webhook/route")).POST as typeof post;
  });
  const now = Math.floor(Date.now() / 1000);
  const event = (customer: string, over: { id?: string; type?: string; status?: string; price?: string; created?: number; sub?: string; cancel?: boolean } = {}) => JSON.stringify({
    id: over.id ?? `evt_${uid()}`, object: "event", type: over.type ?? "customer.subscription.updated", created: over.created ?? now,
    data: { object: { id: over.sub ?? `sub_${customer}`, object: "subscription", customer, status: over.status ?? "active", cancel_at_period_end: over.cancel ?? false, cancel_at: null, items: { data: [{ price: { id: over.price ?? "price_pro" }, current_period_end: now + 86400 * 30 }] } } },
  });
  const deliver = (payload: string, key = secret) => post(new Request("http://localhost/api/stripe/webhook", { method: "POST", body: payload, headers: { "stripe-signature": stripe.webhooks.generateTestHeaderString({ payload, secret: key }) } }));
  const customer = async () => { const b = await brand(); const id = `cus_${uid()}`; ok(await admin.from("subscriptions").insert({ user_id: b.id, stripe_customer_id: id })); return { b, id, plan: async () => effectivePlan(ok(await b.db.from("subscriptions").select("*").single())) }; };

  it("rejects unsigned, wrongly signed and altered events", async () => {
    const { id, plan } = await customer();
    expect((await post(new Request("http://localhost", { method: "POST", body: event(id) }))).status).toBe(400);
    expect((await deliver(event(id), "whsec_someone_else")).status).toBe(400);
    const signed = stripe.webhooks.generateTestHeaderString({ payload: event(id), secret });
    expect((await post(new Request("http://localhost", { method: "POST", body: event(id, { price: "price_business" }), headers: { "stripe-signature": signed } }))).status).toBe(400);
    expect(await plan()).toBe("free");
  });
  it("starts, upgrades, schedules a cancellation and ends a plan", async () => {
    const { b, id, plan } = await customer();
    expect((await deliver(event(id, { created: now }))).status).toBe(200);
    expect(await plan()).toBe("pro");
    ok(await b.db.from("campaigns").select("id"));
    await deliver(event(id, { created: now + 1, price: "price_business" }));
    expect(await plan()).toBe("business");
    ok(await b.db.from("campaigns").insert({ brand_id: b.id, name: "Paid for" }));
    await deliver(event(id, { created: now + 2, price: "price_business", cancel: true }));
    expect(ok(await b.db.from("subscriptions").select("cancel_at_period_end").single())).toEqual({ cancel_at_period_end: true });
    expect(await plan()).toBe("business");
    await deliver(event(id, { created: now + 3, type: "customer.subscription.deleted", status: "canceled", price: "price_business" }));
    expect(await plan()).toBe("free");
    expect(code(await b.db.from("campaigns").insert({ brand_id: b.id, name: "Not paid for" }))).toBe("business_plan_required");
  });
  it("applies an event once and ignores late, older events", async () => {
    const { id, plan } = await customer();
    const payload = event(id, { id: `evt_${uid()}`, created: now + 5, price: "price_business" });
    await deliver(payload);
    expect(await (await deliver(payload)).json()).toMatchObject({ duplicate: true });
    await deliver(event(id, { created: now, price: "price_pro" }));
    expect(await plan()).toBe("business");
  });
  it("gives nothing for an unfinished payment, an unknown price or an unknown customer", async () => {
    const { id, plan } = await customer();
    await deliver(event(id, { status: "incomplete" }));
    expect(await plan()).toBe("free");
    expect((await deliver(event(id, { price: "price_other" }))).status).toBe(500);
    expect((await deliver(event("cus_nobody"))).status).toBe(500);
    expect(await plan()).toBe("free");
  });
});
