import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";
import { z } from "zod";
import { COUNTRIES, CURRENCIES } from "@/lib/constants";
import { passwordProblem } from "@/lib/security/password";

// Messages are keys under "errors" in the message files.
export const name = z.string({ error: "required" }).trim().min(1, "required").max(80, "too_long");
export const email = z.string({ error: "required" }).trim().toLowerCase().max(254, "too_long").pipe(z.email("email_invalid"));
/** A new password. Names, email and known leaks are checked afterwards, by refuseNewPassword. */
export const password = z.string({ error: "required" }).min(1, "required").max(200, "too_long").superRefine((value, ctx) => {
  const problem = passwordProblem(value);
  if (problem) ctx.addIssue({ code: "custom", message: problem });
});
/** Six digits from an authenticator app, however they are spaced. */
export const oneTimeCode = z.string({ error: "required" }).transform((v) => v.replace(/\s/g, "")).pipe(z.string().regex(/^\d{6}$/, "code_invalid"));
export const country = z.string({ error: "required" }).refine((v) => COUNTRIES.includes(v), "required");
export const currency = z.enum(CURRENCIES, { error: "required" });
export const isoDate = z.string({ error: "required" }).regex(/^\d{4}-\d{2}-\d{2}$/, "date_invalid")
  .refine((v) => !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v), "date_invalid");

/** Optional text: an empty box is stored as null. */
export const optionalText = (max: number) => z.string().trim().max(max, "too_long").nullish().transform((v) => v || null);
export const optionalAmount = z.union([z.literal("").transform(() => null), z.null(), z.coerce.number({ error: "number_invalid" }).min(0, "number_invalid").max(100_000_000, "number_invalid")]).optional().transform((v) => v ?? null);
export const optionalCount = z.union([z.literal("").transform(() => null), z.null(), z.coerce.number({ error: "number_invalid" }).int("number_invalid").min(0, "number_invalid").max(10_000_000_000, "number_invalid")]).optional().transform((v) => v ?? null);

/** Adds https:// when it is missing and accepts web addresses only. */
export const normaliseUrl = (value: string): string | null => {
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`);
    if (!["http:", "https:"].includes(url.protocol) || !url.hostname.includes(".") || url.username || url.password) return null;
    url.protocol = "https:";
    return url.toString();
  } catch {
    return null;
  }
};
export const optionalUrl = z.string().trim().max(290, "too_long").nullish().transform((value, ctx) => {
  if (!value) return null;
  const url = normaliseUrl(value);
  if (!url) ctx.addIssue({ code: "custom", message: "url_invalid" });
  return url;
});

/** National or international format in, E.164 out. */
export function parsePhone(value: string | null | undefined, defaultCountry: string): { phone: string | null } | { error: "phone_invalid" } {
  if (!value?.trim()) return { phone: null };
  const parsed = parsePhoneNumberFromString(value, defaultCountry as CountryCode);
  return parsed?.isValid() ? { phone: parsed.number } : { error: "phone_invalid" };
}

export function ageOn(birth: string, today = new Date()): number {
  const [y = 0, m = 0, d = 0] = birth.split("-").map(Number);
  const before = today.getUTCMonth() + 1 < m || (today.getUTCMonth() + 1 === m && today.getUTCDate() < d);
  return today.getUTCFullYear() - y - (before ? 1 : 0);
}
