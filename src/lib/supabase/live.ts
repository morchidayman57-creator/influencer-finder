import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "./client";

/**
 * Opens a channel once the session is loaded. Joining earlier would subscribe as an anonymous visitor,
 * which row-level security refuses for the rest of the page's life. Returns the clean-up function.
 */
export function subscribeSignedIn(name: string, listen: (channel: RealtimeChannel) => RealtimeChannel): () => void {
  const supabase = createClient();
  let channel: RealtimeChannel | undefined;
  let closed = false;
  void supabase.realtime.setAuth().then(() => {
    if (!closed) channel = listen(supabase.channel(name)).subscribe();
  });
  return () => { closed = true; if (channel) void supabase.removeChannel(channel); };
}
