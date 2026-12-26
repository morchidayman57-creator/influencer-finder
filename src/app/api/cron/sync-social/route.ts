import { safeEqual } from "@/lib/security/crypto";
import { syncConnection } from "@/lib/social/sync";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 60;

/** Called daily by Vercel Cron, which sends CRON_SECRET. Refreshes the accounts that waited longest. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !safeEqual(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return Response.json({ error: "Not configured" }, { status: 503 });
  const { data, error } = await admin.from("social_accounts").select("id, social_connections!inner(social_account_id)").order("last_synced_at", { ascending: true, nullsFirst: true }).limit(40);
  if (error) return Response.json({ error: "Storage unavailable" }, { status: 500 });
  const results = [];
  for (const row of data) results.push(await syncConnection(admin, row.id));
  return Response.json({ checked: results.length, failed: results.filter(Boolean).length });
}
