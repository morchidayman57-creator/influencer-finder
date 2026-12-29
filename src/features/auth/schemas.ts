import { z } from "zod";
import { country, email, isoDate, name, password } from "@/lib/validation/fields";

export const registerSchema = z.object({
  account_type: z.enum(["creator", "brand"], { error: "required" }),
  first_name: name, last_name: name, email, password, country, date_of_birth: isoDate,
  terms: z.literal("true", { error: "terms_required" }),
  plan: z.enum(["pro", "business"]).optional().catch(undefined),
  leave_empty: z.string().optional(), // hidden from people; only bots fill it in
});
export const loginSchema = z.object({ email, password: z.string({ error: "required" }).min(1, "required").max(200, "too_long"), next: z.string().optional() });
export const emailSchema = z.object({ email });
export const resetSchema = z.object({ password, confirm: z.string() }).refine((v) => v.password === v.confirm, { path: ["confirm"], error: "password_mismatch" });
