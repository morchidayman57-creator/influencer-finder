"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { subscribeSignedIn } from "@/lib/supabase/live";

/** Re-renders server data when a message or notification arrives, so counters stay current. */
export function LiveRefresh({ userId }: { userId: string }) {
  const router = useRouter();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => { clearTimeout(timer); timer = setTimeout(() => router.refresh(), 400); };
    const stop = subscribeSignedIn(`account-${userId}`, (channel) => channel
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, refresh)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, refresh));
    return () => { clearTimeout(timer); stop(); };
  }, [router, userId]);
  return null;
}
