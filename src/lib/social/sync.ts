import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { decrypt, encrypt } from "@/lib/security/crypto";
import type { Database } from "@/types/database";
import { getProvider } from "./index";
import type { AccountStats, Tokens } from "./types";

type Admin = SupabaseClient<Database>;

/** "Verified" is reserved for accounts whose follower count came from the platform. */
const statColumns = (stats: AccountStats) => ({
  handle: stats.handle, url: stats.url, followers: stats.followers, avg_views: stats.avgViews, engagement_rate: stats.engagementRate,
  external_id: stats.externalId, last_synced_at: new Date().toISOString(), stats_updated_at: new Date().toISOString(),
  verification_status: (stats.followers === null ? "connected" : "verified") as "connected" | "verified",
});

const tokenColumns = (tokens: Tokens) => ({
  access_token_enc: encrypt(tokens.accessToken), refresh_token_enc: tokens.refreshToken ? encrypt(tokens.refreshToken) : null,
  expires_at: tokens.expiresAt?.toISOString() ?? null, scopes: tokens.scopes,
});

/** Stores a freshly authorised account. Returns an error key, or null. */
export async function saveConnection(admin: Admin, creatorId: string, platform: Database["public"]["Enums"]["social_platform"], tokens: Tokens, stats: AccountStats): Promise<string | null> {
  const { data: rows, error } = await admin.from("social_accounts").select("id, creator_id, handle, external_id").eq("platform", platform)
    .or(`external_id.eq."${stats.externalId.replaceAll('"', "")}",creator_id.eq.${creatorId}`);
  if (error) return "unexpected";
  const linked = rows.find((r) => r.external_id === stats.externalId);
  if (linked && linked.creator_id !== creatorId) return "social_taken";
  const existing = linked ?? rows.find((r) => r.creator_id === creatorId && r.handle.toLowerCase() === stats.handle.toLowerCase());

  const saved = existing
    ? await admin.from("social_accounts").update(statColumns(stats)).eq("id", existing.id).select("id").single()
    : await admin.from("social_accounts").insert({ creator_id: creatorId, platform, ...statColumns(stats) }).select("id").single();
  if (saved.error) return saved.error.message === "too_many_items" ? "too_many_items" : "unexpected";
  const { error: tokenError } = await admin.from("social_connections").upsert({ social_account_id: saved.data.id, ...tokenColumns(tokens) });
  return tokenError ? "unexpected" : null;
}

/** Reads fresh numbers from the platform. On failure the stored numbers and their date stay as they were. */
export async function syncConnection(admin: Admin, accountId: string): Promise<string | null> {
  const { data: row } = await admin.from("social_accounts").select("id, platform, social_connections(*)").eq("id", accountId).maybeSingle();
  if (!row?.social_connections) return "not_found";
  const provider = getProvider(row.platform);
  if (!provider) return "social_not_configured";
  const c = row.social_connections;
  try {
    let tokens: Tokens = { accessToken: decrypt(c.access_token_enc), refreshToken: c.refresh_token_enc ? decrypt(c.refresh_token_enc) : null, expiresAt: c.expires_at ? new Date(c.expires_at) : null, scopes: c.scopes };
    const margin = row.platform === "instagram" ? 7 * 86_400_000 : 60_000;
    if (tokens.expiresAt && tokens.expiresAt.getTime() - Date.now() < margin) {
      tokens = await provider.refresh(tokens);
      const { error } = await admin.from("social_connections").update(tokenColumns(tokens)).eq("social_account_id", accountId);
      if (error) throw error;
    }
    const { error } = await admin.from("social_accounts").update(statColumns(await provider.fetchAccount(tokens.accessToken))).eq("id", accountId);
    if (error) throw error;
    return null;
  } catch (cause) {
    console.error("social sync failed", row.platform, cause instanceof Error ? cause.message : cause);
    return "social_sync_failed";
  }
}
