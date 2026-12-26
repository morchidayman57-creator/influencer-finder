"use server";

import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { failure, parseForm, success, type ActionState } from "@/lib/action";
import { isSupabaseConfigured, SITE_URL } from "@/lib/env";
import { rateLimit } from "@/lib/security/rate-limit";
import { safePath } from "@/lib/security/safe-redirect";
import { createClient } from "@/lib/supabase/server";
import { ageOn } from "@/lib/validation/fields";
import { emailSchema, loginSchema, registerSchema, resetSchema } from "./schemas";

const AUTH_ERRORS: Record<string, string> = {
  invalid_credentials: "invalid_credentials", email_not_confirmed: "email_not_confirmed", weak_password: "password_weak",
  same_password: "same_password", over_email_send_rate_limit: "rate_limited", over_request_rate_limit: "rate_limited",
};
const authFailure = (error: { code?: string; message: string }) => {
  if (!AUTH_ERRORS[error.code ?? ""]) console.error("auth error", error.code, error.message);
  return failure(AUTH_ERRORS[error.code ?? ""] ?? "unexpected");
};
const confirmUrl = (next: string) => `${SITE_URL}/auth/confirm?next=${encodeURIComponent(next)}`;

export async function register(_: ActionState, form: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured) return failure("not_configured");
  const { data, failed } = parseForm(registerSchema, form);
  if (failed) return failed;
  if (!(await rateLimit("register", 10, 3600))) return failure("rate_limited");

  const supabase = await createClient();
  const { data: rule } = await supabase.from("eligibility_rules").select("min_age").eq("country", data.country).maybeSingle();
  if (ageOn(data.date_of_birth) < (rule?.min_age ?? 18)) return failure("check_fields", { date_of_birth: "underage" });

  const locale = await getLocale();
  // A database trigger checks this metadata again and creates the profile. It accepts only "creator" and "brand".
  const { error } = await supabase.auth.signUp({
    email: data.email, password: data.password,
    options: {
      emailRedirectTo: confirmUrl(data.plan ? "/pricing" : "/dashboard"),
      data: { account_type: data.account_type, first_name: data.first_name, last_name: data.last_name, country: data.country, date_of_birth: data.date_of_birth, locale, terms_accepted: "true" },
    },
  });
  // An address that already has an account gets the same answer, so nobody can probe for members.
  if (error && error.code !== "user_already_exists") return authFailure(error);
  return redirect({ href: { pathname: "/verify-email", query: { email: data.email } }, locale });
}

export async function login(_: ActionState, form: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured) return failure("not_configured");
  const { data, failed } = parseForm(loginSchema, form);
  if (failed) return failed;
  if (!(await rateLimit("login-ip", 30, 900)) || !(await rateLimit("login-email", 10, 900, data.email))) return failure("rate_limited");
  const supabase = await createClient();
  const { data: session, error } = await supabase.auth.signInWithPassword({ email: data.email, password: data.password });
  if (error) return authFailure(error);
  const { data: profile } = await supabase.from("profiles").select("preferred_locale").eq("id", session.user.id).maybeSingle();
  return redirect({ href: safePath(data.next, "/dashboard"), locale: profile?.preferred_locale ?? (await getLocale()) });
}

export async function logout() {
  await (await createClient()).auth.signOut();
  redirect({ href: "/", locale: await getLocale() });
}

export async function requestPasswordReset(_: ActionState, form: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured) return failure("not_configured");
  const { data, failed } = parseForm(emailSchema, form);
  if (failed) return failed;
  if (!(await rateLimit("reset-ip", 10, 3600)) || !(await rateLimit("reset-email", 3, 3600, data.email))) return failure("rate_limited");
  const { error } = await (await createClient()).auth.resetPasswordForEmail(data.email, { redirectTo: confirmUrl("/reset-password") });
  if (error) console.error("password reset failed", error.code);
  return success(); // the same answer whether or not the address has an account
}

export async function resendVerification(_: ActionState, form: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured) return failure("not_configured");
  const { data, failed } = parseForm(emailSchema, form);
  if (failed) return failed;
  if (!(await rateLimit("resend", 5, 3600, data.email))) return failure("rate_limited");
  const { error } = await (await createClient()).auth.resend({ type: "signup", email: data.email, options: { emailRedirectTo: confirmUrl("/dashboard") } });
  if (error) console.error("resend failed", error.code);
  return success();
}

/** Reached from the emailed link, which has already signed the person in. */
export async function resetPassword(_: ActionState, form: FormData): Promise<ActionState> {
  const { data, failed } = parseForm(resetSchema, form);
  if (failed) return failed;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return failure("link_expired");
  const { error } = await supabase.auth.updateUser({ password: data.password });
  if (error) return authFailure(error);
  await supabase.auth.signOut({ scope: "others" });
  return redirect({ href: "/dashboard", locale: await getLocale() });
}
