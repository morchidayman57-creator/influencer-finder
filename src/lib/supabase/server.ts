import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";
import type { Database } from "@/types/database";
import { forwardAgent, SESSION_COOKIE } from "./cookies";

/** Acts as the signed-in user: row level security applies to every query. */
export async function createClient() {
  const [store, h] = await Promise.all([cookies(), headers()]);
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
    cookieOptions: SESSION_COOKIE,
    global: forwardAgent(h.get("user-agent")),
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Server Components cannot write cookies. The proxy refreshes the session instead.
        }
      },
    },
  });
}
