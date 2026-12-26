import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Bypasses row level security. Use it only for work no user may do directly:
 * webhooks, account deletion, OAuth tokens, rate limits and view counting.
 * Returns null when the secret key is not configured.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!SUPABASE_URL || !key) return null;
  return createClient<Database>(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
