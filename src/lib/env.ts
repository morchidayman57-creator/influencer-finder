// Public values. NEXT_PUBLIC_* names must be written out in full so that Next.js can inline them.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** Without a database the public pages still render; everything else explains what is missing. */
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);
