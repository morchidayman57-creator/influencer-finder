"use server";

import { getLocale } from "next-intl/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import { failure, parseForm, success, type ActionState } from "@/lib/action";
import { getLogin } from "@/lib/auth";
import { isSupabaseConfigured, SITE_URL } from "@/lib/env";
import { refuseNewPassword } from "@/lib/security/breached";
import { rememberDevice } from "@/lib/security/device";
import { rateLimit } from "@/lib/security/rate-limit";
import { redeemRecoveryCode } from "@/lib/security/recovery-codes";
import { safePath } from "@/lib/security/safe-redirect";
import { createAdminClient } from "@/lib/supabase/admin";
import { SESSION_COOKIE, SIGNUP_COOKIE } from "@/lib/supabase/cookies";
import { createClient } from "@/lib/supabase/server";
import { ageOn, oneTimeCode } from "@/lib/validation/fields";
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
  const locale = await getLocale();
  const checkInbox = () => redirect({ href: { pathname: "/verify-email", query: { email: data.email } }, locale });
  if (data.leave_empty) return checkInbox();
  if (!(await rateLimit("register", 10, 3600)) || !(await rateLimit("register-email", 5, 3600, data.email))) return failure("rate_limited");
  const refused = await refuseNewPassword(data.password, [data.first_name, data.last_name, data.email]);
  if (refused) return failure("check_fields", { password: refused });

  const supabase = await createClient();
  const { data: rule } = await supabase.from("eligibility_rules").select("min_age").eq("country", data.country).maybeSingle();
  if (ageOn(data.date_of_birth) < (rule?.min_age ?? 18)) return failure("check_fields", { date_of_birth: "underage" });

  // The database accepts a new account only with a ticket, so nobody can register around the checks above.
  const ticket = await createAdminClient()?.rpc("open_signup", { p_email: data.email });
  if (!ticket?.data) {
    console.error("sign-up ticket refused", ticket?.error?.message ?? "no secret key");
    return failure("service_unavailable");
  }
  // A database trigger checks this metadata again and creates the profile. It accepts only "creator" and "brand".
  const { data: created, error } = await supabase.auth.signUp({
    email: data.email, password: data.password,
    options: {
      emailRedirectTo: confirmUrl(data.plan ? "/pricing" : "/dashboard"),
      data: { account_type: data.account_type, first_name: data.first_name, last_name: data.last_name, country: data.country, date_of_birth: data.date_of_birth, locale, terms_accepted: "true", signup_ticket: ticket.data },
    },
  });
  // An address that already has an account gets the same answer, so nobody can probe for members.
  if (error?.code === "email_address_invalid") return failure("check_fields", { email: "email_refused" });
  if (error && error.code !== "user_already_exists") return authFailure(error);
  if (created.user) (await cookies()).set(SIGNUP_COOKIE, created.user.id, { ...SESSION_COOKIE, maxAge: 60 * 60 * 24 });
  return checkInbox();
}

export async function login(_: ActionState, form: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured) return failure("not_configured");
  const { data, failed } = parseForm(loginSchema, form);
  if (failed) return failed;
  if (!(await rateLimit("login-ip", 30, 900)) || !(await rateLimit("login-email", 10, 900, data.email))) return failure("rate_limited");
  const supabase = await createClient();
  const { data: session, error } = await supabase.auth.signInWithPassword({ email: data.email, password: data.password });
  if (error) return authFailure(error);
  const { user } = session;
  if (user.factors?.some((f) => f.status === "verified")) {
    return redirect({ href: { pathname: "/two-factor", query: { next: safePath(data.next, "/dashboard") } }, locale: await getLocale() });
  }
  await rememberDevice(user.id, { notify: true });
  return redirect({ href: safePath(data.next, "/dashboard"), locale: await preferredLocale(user.id) });
}

const preferredLocale = async (userId: string) =>
  (await (await createClient()).from("profiles").select("preferred_locale").eq("id", userId).maybeSingle()).data?.preferred_locale ?? (await getLocale());

/** Second step: the code shown by the authenticator app. */
export async function verifySecondStep(_: ActionState, form: FormData): Promise<ActionState> {
  const current = await getLogin();
  if (!current) return redirect({ href: "/login", locale: await getLocale() });
  const next = safePath(form.get("next"), "/dashboard");
  if (current.pending) {
    const { data, failed } = parseForm(z.object({ code: oneTimeCode }), form);
    if (failed) return failed;
    if (!(await rateLimit("second-step", 10, 900, current.user.id))) return failure("rate_limited");
    const { mfa } = (await createClient()).auth;
    let accepted = false;
    for (const factor of current.factors) accepted ||= !(await mfa.challengeAndVerify({ factorId: factor.id, code: data.code })).error;
    if (!accepted) return failure("check_fields", { code: "code_wrong" });
    await rememberDevice(current.user.id, { notify: true });
  }
  return redirect({ href: next, locale: await preferredLocale(current.user.id) });
}

/** For a lost phone. The code turns two-step verification off, so that a new phone can be added. */
export async function signInWithRecoveryCode(_: ActionState, form: FormData): Promise<ActionState> {
  const current = await getLogin();
  const admin = createAdminClient();
  if (!current?.pending) return redirect({ href: "/login", locale: await getLocale() });
  if (!admin) return failure("service_unavailable");
  const { data, failed } = parseForm(z.object({ recovery: z.string({ error: "required" }).trim().min(1, "required").max(60, "too_long") }), form);
  if (failed) return failed;
  if (!(await rateLimit("second-step", 10, 900, current.user.id))) return failure("rate_limited");
  if (!(await redeemRecoveryCode(current.user.id, data.recovery))) return failure("check_fields", { recovery: "code_wrong" });
  for (const factor of current.factors) {
    const { error } = await admin.auth.admin.mfa.deleteFactor({ userId: current.user.id, id: factor.id });
    if (error) { console.error("factor not removed", error.message); return failure("unexpected"); }
  }
  await rememberDevice(current.user.id, { notify: true });
  const locale = await preferredLocale(current.user.id);
  const { data: profile } = await (await createClient()).from("profiles").select("account_type").eq("id", current.user.id).maybeSingle();
  return redirect({ href: `/dashboard/${profile?.account_type ?? "brand"}/settings?protect=recovered#security`, locale });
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

/**
 * Reached from the emailed link, which has already signed the person in. The link must be recent: otherwise
 * anyone who finds a computer left signed in could set a new password without knowing the current one.
 */
export async function resetPassword(_: ActionState, form: FormData): Promise<ActionState> {
  const { data, failed } = parseForm(resetSchema, form);
  if (failed) return failed;
  const current = await getLogin();
  if (!current || current.pending) return failure("link_expired");
  const viaEmail = current.methods.some((m) => !["password", "totp"].includes(m.method) && m.timestamp > Date.now() / 1000 - 3600);
  if (!viaEmail) return failure("link_expired");
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("first_name, last_name").eq("id", current.user.id).maybeSingle();
  const refused = await refuseNewPassword(data.password, [profile?.first_name ?? "", profile?.last_name ?? "", current.user.email ?? ""]);
  if (refused) return failure("check_fields", { password: refused });
  const { error } = await supabase.auth.updateUser({ password: data.password });
  if (error) return authFailure(error);
  await supabase.auth.signOut({ scope: "others" });
  return redirect({ href: "/dashboard", locale: await getLocale() });
}
