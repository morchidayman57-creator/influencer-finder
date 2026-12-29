import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";

/**
 * Live updates are the only thing the browser asks Supabase for directly. The session cookie is out of reach
 * of scripts, so the short-lived access token comes from our server and is kept in memory only.
 */
type Token = { token: string; expires_at: number } | null;
let client: SupabaseClient | undefined;
let current: Promise<Token> | undefined;
let listeners = 0;

async function accessToken(): Promise<string | null> {
  const known = await current;
  if (known && known.expires_at * 1000 > Date.now() + 60_000) return known.token;
  current = fetch("/api/account/live-token", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() as Promise<Token> : null), () => null);
  return (await current)?.token ?? null;
}

/**
 * Opens a channel once the session is loaded. Joining earlier would subscribe as an anonymous visitor,
 * which row-level security refuses for the rest of the page's life. Returns the clean-up function.
 */
export function subscribeSignedIn(name: string, listen: (channel: RealtimeChannel) => RealtimeChannel): () => void {
  const supabase = (client ??= createClient(SUPABASE_URL, SUPABASE_KEY, { accessToken }));
  let channel: RealtimeChannel | undefined;
  let closed = false;
  listeners++;
  void supabase.realtime.setAuth().then(() => {
    if (!closed) channel = listen(supabase.channel(name)).subscribe();
  });
  return () => {
    if (closed) return;
    closed = true;
    if (channel) void supabase.removeChannel(channel);
    if (--listeners === 0) current = undefined; // someone else may sign in next, in the same tab
  };
}
