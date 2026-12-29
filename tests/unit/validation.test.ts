import { describe, expect, it } from "vitest";
import { registerSchema, resetSchema } from "@/features/auth/schemas";
import { proposalSchema } from "@/features/collaborations/schemas";
import { profileCompletion } from "@/features/creators/completion";
import { creatorProfileSchema, socialAccountSchema } from "@/features/creators/schemas";
import { ageOn, email, isoDate, normaliseUrl, optionalAmount, parsePhone, password } from "@/lib/validation/fields";

const messages = (r: { success: boolean; error?: { issues: { message: string }[] } }) => r.error?.issues.map((i) => i.message) ?? [];

describe("fields", () => {
  it("normalises email addresses", () => expect(email.parse("  Ana@Example.COM ")).toBe("ana@example.com"));
  it.each([["Short-1a", "password_short"], ["onlyletterslong", "password_weak"], ["12345678901234", "password_weak"], ["Password-12345!", "password_common"], ["", "required"]])("rejects the password %s", (value, key) => {
    expect(messages(password.safeParse(value))).toContain(key);
  });
  it.each(["2026-02-30", "26-01-01", "2026-13-01", ""])("rejects the date %j", (value) => expect(isoDate.safeParse(value).success).toBe(false));
  it("stores an empty amount as null, not zero", () => {
    expect(optionalAmount.parse("")).toBeNull();
    expect(optionalAmount.parse(undefined)).toBeNull();
    expect(optionalAmount.parse("0")).toBe(0);
    expect(optionalAmount.safeParse("-1").success).toBe(false);
    expect(optionalAmount.safeParse("abc").success).toBe(false);
  });
  it("accepts only web addresses", () => {
    expect(normaliseUrl("example.com/a")).toBe("https://example.com/a");
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "https://user:pw@example.com", "localhost", "ftp://example.com"]) expect(normaliseUrl(bad)).toBeNull();
  });
  it("turns phone numbers into E.164", () => {
    expect(parsePhone("06 12 34 56 78", "FR")).toEqual({ phone: "+33612345678" });
    expect(parsePhone("+254 712 345678", "FR")).toEqual({ phone: "+254712345678" });
    expect(parsePhone("", "FR")).toEqual({ phone: null });
    expect(parsePhone("123", "FR")).toEqual({ error: "phone_invalid" });
  });
  it("computes age around the birthday", () => {
    expect(ageOn("2008-06-15", new Date("2026-06-14T12:00:00Z"))).toBe(17);
    expect(ageOn("2008-06-15", new Date("2026-06-15T00:00:00Z"))).toBe(18);
  });
});

describe("forms", () => {
  const register = { account_type: "creator", first_name: "Ana", last_name: "Silva", email: "a@example.com", password: "Quiet-river-58", country: "PT", date_of_birth: "1995-01-01", terms: "true" };
  it("accepts a complete registration", () => expect(registerSchema.safeParse(register).success).toBe(true));
  it("never accepts an administrator account type", () => expect(registerSchema.safeParse({ ...register, account_type: "admin" }).success).toBe(false));
  it("needs the terms", () => expect(registerSchema.safeParse({ ...register, terms: undefined }).success).toBe(false));
  it("needs matching passwords", () => expect(messages(resetSchema.safeParse({ password: "Quiet-river-58", confirm: "Quiet-river-59" }))).toEqual(["password_mismatch"]));

  const proposal = { creator_id: crypto.randomUUID(), campaign_id: "", campaign_name: "Spring", platform: "tiktok", content_format: "video", description: "A video about shoes", budget: "500", currency: "EUR", deliverables: "1 video", deadline: "2999-01-01" };
  it("accepts a proposal without a campaign", () => expect(proposalSchema.parse(proposal)).toMatchObject({ budget: 500, campaign_id: null, additional_info: null }));
  it("does not read an empty budget as zero", () => expect(messages(proposalSchema.safeParse({ ...proposal, budget: "" }))).toContain("required"));
  it("rejects a deadline in the past", () => expect(messages(proposalSchema.safeParse({ ...proposal, deadline: "2020-01-01" }))).toContain("deadline_past"));

  const profile = { display_name: "Ana", username: "ana.films", bio: "Short films about surfing in Portugal.", country: "PT", categories: ["travel"], languages: ["pt"], price_min: "100", price_max: "50", currency: "EUR", contact_preference: "messages_and_proposals" };
  it("checks the price range", () => expect(messages(creatorProfileSchema.safeParse(profile))).toContain("price_range"));
  it("needs a category", () => expect(messages(creatorProfileSchema.safeParse({ ...profile, price_max: "", categories: [] }))).toContain("category_required"));
  it("accepts links to the chosen platform only", () => {
    const account = { platform: "tiktok", handle: "@ana", url: "", followers: "1000", avg_views: "", engagement_rate: "" };
    expect(socialAccountSchema.parse(account)).toMatchObject({ handle: "ana", url: "https://www.tiktok.com/@ana", followers: 1000, avg_views: null });
    for (const url of ["https://evil.example/tiktok.com", "https://tiktok.com.evil.example/@ana", "https://www.instagram.com/ana"]) expect(messages(socialAccountSchema.safeParse({ ...account, url }))).toContain("social_url_invalid");
  });
});

it("a profile can be published once the required parts exist", () => {
  const empty = { avatar_path: null, username: null, display_name: null, bio: null, languages: [], price_min: null, categories: [], social_accounts: [], portfolio_items: [] };
  expect(profileCompletion(empty)).toMatchObject({ percent: 0, canPublish: false });
  const ready = { ...empty, username: "ana", display_name: "Ana", bio: "x".repeat(20), categories: [1], social_accounts: [1] };
  expect(profileCompletion(ready)).toMatchObject({ percent: 56, canPublish: true });
});
