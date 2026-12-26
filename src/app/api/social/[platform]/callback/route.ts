import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/auth";
import type { Platform } from "@/lib/constants";
import { SITE_URL } from "@/lib/env";
import { safeEqual } from "@/lib/security/crypto";
import { getProvider } from "@/lib/social";
import { saveConnection } from "@/lib/social/sync";
import { createAdminClient } from "@/lib/supabase/admin";

const cookieSchema = z.object({ state: z.string(), verifier: z.string(), platform: z.string(), user: z.string() });

export async function GET(request: NextRequest, { params }: RouteContext<"/api/social/[platform]/callback">) {
  const platform = (await params).platform as Platform;
  const back = (query: string) => NextResponse.redirect(`${SITE_URL}/dashboard/creator/social-accounts?${query}`);
  const store = await cookies();
  let saved: z.infer<typeof cookieSchema> | null = null;
  try { saved = cookieSchema.parse(JSON.parse(store.get("social_oauth")?.value ?? "")); } catch { /* missing or altered */ }
  store.delete({ name: "social_oauth", path: "/api/social" });

  const account = await getAccount();
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state") ?? "";
  // The state ties the answer to the browser, account and platform that started the request.
  if (!saved || !account || saved.user !== account.id || saved.platform !== platform || !safeEqual(saved.state, state)) return back("error=social_expired");
  if (!code) return back("error=social_cancelled");
  const provider = getProvider(platform);
  const admin = createAdminClient();
  if (!provider || !admin) return back("error=social_not_configured");

  try {
    const tokens = await provider.exchangeCode({ code, redirectUri: `${SITE_URL}/api/social/${platform}/callback`, codeVerifier: saved.verifier });
    const error = await saveConnection(admin, account.id, platform, tokens, await provider.fetchAccount(tokens.accessToken));
    return back(error ? `error=${error}` : "connected=1");
  } catch (cause) {
    console.error("social connection failed", platform, cause instanceof Error ? cause.message : cause);
    return back("error=social_sync_failed");
  }
}
