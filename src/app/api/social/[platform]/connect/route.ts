import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getAccount } from "@/lib/auth";
import { PLATFORMS, type Platform } from "@/lib/constants";
import { SITE_URL } from "@/lib/env";
import { randomToken, sha256 } from "@/lib/security/crypto";
import { getProvider } from "@/lib/social";

export async function GET(_: Request, { params }: RouteContext<"/api/social/[platform]/connect">) {
  const platform = (await params).platform as Platform;
  const account = await getAccount();
  const back = (query: string) => NextResponse.redirect(`${SITE_URL}/dashboard/creator/social-accounts?${query}`);
  if (!PLATFORMS.includes(platform) || account?.profile.account_type !== "creator" || account.profile.status !== "active") return NextResponse.redirect(`${SITE_URL}/login`);
  const provider = getProvider(platform);
  if (!provider) return back("error=social_not_configured");

  const state = randomToken();
  const verifier = randomToken();
  (await cookies()).set("social_oauth", JSON.stringify({ state, verifier, platform, user: account.id }), {
    httpOnly: true, secure: SITE_URL.startsWith("https:"), sameSite: "lax", path: "/api/social", maxAge: 600,
  });
  return NextResponse.redirect(provider.authorizeUrl({ state, redirectUri: `${SITE_URL}/api/social/${platform}/callback`, codeChallenge: sha256(verifier) }));
}
