import { getAccount } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** The access token for live updates (see src/lib/supabase/live.ts). Browsers let only this site read the answer. */
export async function GET() {
  const headers = { "cache-control": "no-store" };
  if (!(await getAccount())) return Response.json({ error: "Sign in first" }, { status: 401, headers });
  const { data: { session } } = await (await createClient()).auth.getSession();
  if (!session) return Response.json({ error: "Sign in first" }, { status: 401, headers });
  return Response.json({ token: session.access_token, expires_at: session.expires_at ?? 0 }, { headers });
}
