import { beforeEach, expect, it, vi } from "vitest";
import { failure } from "@/lib/action";

const state = vi.hoisted(() => ({ allowed: true, sessions: vi.fn() }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "en" }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(`redirect ${url}`); } }));
vi.mock("@/i18n/navigation", () => ({ getPathname: ({ href }: { href: string }) => href }));
vi.mock("@/lib/auth", () => ({ requireAccount: async () => ({ id: "brand-1", email: "b@test.invalid", profile: { account_type: "brand", preferred_locale: "en" }, subscription: { source: "stripe", status: "canceled", stripe_customer_id: "cus_1" } }) }));
vi.mock("@/lib/security/rate-limit", () => ({ rateLimit: async () => state.allowed }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/stripe/server", () => ({
  isBillingConfigured: () => true, priceFor: (plan: string) => ({ pro: "price_of_pro", business: "price_of_business" })[plan],
  getStripe: () => ({ checkout: { sessions: { create: state.sessions } } }),
}));
const { startCheckout } = await import("@/features/subscriptions/actions");

const send = (fields: Record<string, string>) => {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.append(name, value);
  return startCheckout(failure("unexpected"), form);
};
beforeEach(() => { state.allowed = true; state.sessions.mockReset().mockResolvedValue({ url: "https://checkout.stripe.com/x" }); });

it("ignores any price, amount, quantity or account added in the browser", async () => {
  await expect(send({
    plan: "business", price: "price_of_pro", amount: "1", unit_amount: "100", quantity: "0", currency: "XOF", customer: "cus_other", user_id: "someone-else",
    "line_items[0][price]": "price_one_euro", discounts: "100", mode: "setup",
  })).rejects.toThrow("redirect https://checkout.stripe.com/x");
  const [sent] = state.sessions.mock.calls[0]!;
  expect(sent).toMatchObject({ mode: "subscription", customer: "cus_1", client_reference_id: "brand-1", line_items: [{ price: "price_of_business", quantity: 1 }], subscription_data: { metadata: { user_id: "brand-1" } } });
  for (const key of ["discounts", "amount", "currency"]) expect(sent).not.toHaveProperty(key);
});

it("refuses a plan that does not exist", async () => {
  for (const plan of ["free", "admin", "price_one_euro", "", "__proto__"]) expect((await send({ plan })).ok).toBe(false);
  expect(state.sessions).not.toHaveBeenCalled();
});

it("stops someone who opens payment pages in a loop", async () => {
  state.allowed = false;
  expect(await send({ plan: "pro" })).toMatchObject({ ok: false, error: "rate_limited" });
  expect(state.sessions).not.toHaveBeenCalled();
});
