import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { SITE_URL } from "@/lib/env";
import { safePath } from "@/lib/security/safe-redirect";
import { createClient } from "@/lib/supabase/server";

const TYPES: string[] = ["email", "signup", "recovery", "email_change"] satisfies EmailOtpType[];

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
  const supabase = await createClient();

  let ok = false;
  if (token && TYPES.includes(type)) ok = !(await supabase.auth.verifyOtp({ token_hash: token, type: type as EmailOtpType })).error;
  else if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  if (!ok) return NextResponse.redirect(`${SITE_URL}/login?error=link`);

  const { data: profile } = await supabase.from("profiles").select("preferred_locale").maybeSingle();
  const prefix = profile?.preferred_locale === "fr" ? "/fr" : "";
  return NextResponse.redirect(`${SITE_URL}${prefix}${type === "recovery" ? "/reset-password" : destination(params.get("next"))}`);
}
