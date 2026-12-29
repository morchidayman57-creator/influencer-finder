import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";
import { rateLimit } from "./rate-limit";

/**
 * Confirms that the person at the keyboard knows the password before a sensitive change.
 * It uses a separate session, closed at once: signing in with the main one would undo two-step verification.
 */
export async function passwordIsCorrect(email: string, value: FormDataEntryValue | null): Promise<boolean> {
  if (typeof value !== "string" || !value || !(await rateLimit("confirm-password", 10, 900, email))) return false;
  const probe = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await probe.auth.signInWithPassword({ email, password: value });
  if (error) return false;
  await probe.auth.signOut({ scope: "local" });
  return true;
}
