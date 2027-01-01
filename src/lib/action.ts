import type { z } from "zod";

export type ActionState = {
  ok: boolean;
  /** Key under "errors" in the message files. */
  error?: string;
  fieldErrors?: Record<string, string>;
  /** Changes on every submission so that the same message can be shown twice. */
  at?: number;
};
export type FormAction = (state: ActionState, form: FormData) => Promise<ActionState>;

export const success = (): ActionState => ({ ok: true, at: Date.now() });
export const failure = (error: string, fieldErrors?: Record<string, string>): ActionState => ({ ok: false, error, fieldErrors, at: Date.now() });

/** Codes raised by the database (see supabase/migrations) that people can act on. */
const DATABASE_CODES = new Set([
  "invalid_account_type", "invalid_country", "terms_required", "invalid_date_of_birth", "underage", "username_reserved",
  "profile_incomplete", "too_many_items", "brands_only", "creator_unavailable", "favorites_limit", "account_suspended",
  "conversation_blocked", "recipient_unavailable", "rate_limited", "messages_limit", "conversations_limit", "duplicate_message",
  "business_plan_required", "brand_profile_incomplete", "deadline_past", "campaign_unavailable", "review_not_allowed",
  "forbidden", "not_found", "invalid_transition", "note_required", "cannot_invite_self", "team_limit", "already_invited",
  "cannot_moderate_admin", "reason_required", "stripe_subscription_active", "social_url_invalid",
]);

export function databaseFailure(error: { message: string; code?: string }, unique = "already_exists"): ActionState {
  if (DATABASE_CODES.has(error.message)) return failure(error.message);
  if (error.code === "23505") return failure(unique);
  if (error.code === "42501") return failure("forbidden");
  if (error.code === "22P02") return failure("not_found"); // an identifier altered in the browser
  console.error("database error", error.code, error.message);
  return failure("unexpected");
}

/** Control characters, except tabs and line breaks, and marks that reverse the reading order to disguise a name. */
const INVISIBLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g;

export function parseForm<T extends z.ZodType>(schema: T, form: FormData):
  { data: z.output<T>; failed: null } | { data: null; failed: ActionState } {
  const raw: Record<string, unknown> = {};
  const read = (key: string, value: FormDataEntryValue | null) => (typeof value === "string" && !/password|confirm/.test(key) ? value.replace(INVISIBLE, "") : value);
  for (const key of new Set(form.keys())) {
    if (key.startsWith("$")) continue;
    // "name[]" marks a list, even when it holds a single value.
    if (key.endsWith("[]")) raw[key.slice(0, -2)] = form.getAll(key).filter((v) => v !== "").map((v) => read(key, v));
    else raw[key] = read(key, form.get(key));
  }
  const result = schema.safeParse(raw);
  if (result.success) return { data: result.data, failed: null };
  const fieldErrors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const name = String(issue.path[0] ?? "");
    if (name && !fieldErrors[name]) fieldErrors[name] = /^[a-z_]+$/.test(issue.message) ? issue.message : "invalid";
  }
  return { data: null, failed: failure("check_fields", fieldErrors) };
}
