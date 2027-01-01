import type { EmailOtpType, Session } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { SITE_URL } from "@/lib/env";
import { rememberDevice } from "@/lib/security/device";
import { safePath } from "@/lib/security/safe-redirect";
import { SIGNUP_COOKIE } from "@/lib/supabase/cookies";
import { createClient } from "@/lib/supabase/server";

const TYPES: string[] = ["email", "signup", "recovery", "email_change"] satisfies EmailOtpType[];

const CODE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** `next` is a path, or this site's own address when it comes from an email template. */
function destination(value: string | null): string {
  if (!value) return "/dashboard";
  if (value.startsWith(`${SITE_URL}/`)) {
    const url = new URL(value);
    return url.pathname === "/auth/confirm" ? safePath(url.searchParams.get("next"), "/dashboard") : safePath(url.pathname + url.search, "/dashboard");
  }
  return safePath(value, "/dashboard");
}

/** Every emailed link ends here: sign-up confirmation, password recovery and address changes. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const token = params.get("token_hash");
  const type = params.get("type") ?? "";
  const code = params.get("code");
  const next = destination(params.get("next"));
  const supabase = await createClient();
  const store = await cookies();
  const to = (path: string) => NextResponse.redirect(`${SITE_URL}${path}`);

  let session: Session | null = null;
  let signup = type === "email" || type === "signup";
  if (token && TYPES.includes(type)) {
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: token, type: type as EmailOtpType });
    if (error) return to("/login?error=link");
    session = data.session;
  } else if (code && CODE.test(code)) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error?.code === "flow_state_not_found" || error?.code === "flow_state_expired") return to("/login?error=link");
    // Supabase has already accepted the link, but it opens a session only in the browser that asked for it.
    if (error) return to(next === "/reset-password" ? "/login?error=browser" : "/login?confirmed=1");
    session = data.session;
    const { data: verified } = await supabase.auth.getClaims();
    signup = ((verified?.claims.amr ?? []) as { method?: string }[])[0]?.method === "email/signup";
  } else return to("/login?error=link");

  const { data: profile } = await supabase.from("profiles").select("preferred_locale").maybeSingle();
  const prefix = profile?.preferred_locale === "fr" ? "/fr" : "";
  if (signup && session) {
    // Someone else may have registered this address with a password of their own. Only the browser that created
    // the account goes straight in. Everyone else shows that they know the password, or replaces it.
    const mine = store.get(SIGNUP_COOKIE)?.value === session.user.id;
    store.delete({ name: SIGNUP_COOKIE, path: "/" });
    if (!mine) {
      await supabase.auth.signOut({ scope: "local" });
      return to(`${prefix}/login?confirmed=1`);
    }
  }
  if (session) await rememberDevice(session.user.id, { notify: false });
  return to(`${prefix}${type === "recovery" ? "/reset-password" : next}`);
}
