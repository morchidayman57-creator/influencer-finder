import { createServerClient } from "@supabase/ssr";
import createIntlMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "@/i18n/routing";
import { SUPABASE_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/env";
import { contentSecurityPolicy } from "@/lib/security/csp";
import { forwardAgent, SESSION_COOKIE } from "@/lib/supabase/cookies";

const handleI18n = createIntlMiddleware(routing);

export async function proxy(request: NextRequest) {
  const refreshed: { name: string; value: string; options: object }[] = [];
  let signedIn = false;

  if (isSupabaseConfigured) {
    const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
      cookieOptions: SESSION_COOKIE,
      global: forwardAgent(request.headers.get("user-agent")),
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          for (const cookie of list) {
            request.cookies.set(cookie.name, cookie.value); // so this request already sees the new session
            refreshed.push(cookie);
          }
        },
      },
    });
    const { data } = await supabase.auth.getClaims();
    signedIn = Boolean(data?.claims);
  }

  // Next.js reads the nonce from this request header and puts it on its own scripts.
  const policy = contentSecurityPolicy(btoa(crypto.randomUUID()));
  request.headers.set("content-security-policy", policy);

  // A first, cheap gate. Pages and database policies make the real decision.
  const path = request.nextUrl.pathname.replace(/^\/fr(?=\/|$)/, "") || "/";
  let response: NextResponse;
  if (!signedIn && /^\/(dashboard|admin)(\/|$)/.test(path)) {
    const url = new URL(request.nextUrl.pathname.startsWith("/fr") ? "/fr/login" : "/login", request.url);
    url.searchParams.set("next", path + request.nextUrl.search);
    response = NextResponse.redirect(url);
  } else {
    response = handleI18n(request);
  }
  response.headers.set("content-security-policy", policy);
  for (const { name, value, options } of refreshed) response.cookies.set(name, value, options);
  return response;
}

export const config = {
  // Usernames may contain dots, so static files are listed by name rather than by "has an extension".
  matcher: ["/((?!api/|auth/|_next/|_vercel/|images/|favicon.ico|icon.svg|robots.txt|sitemap.xml|opengraph-image).*)"],
};
