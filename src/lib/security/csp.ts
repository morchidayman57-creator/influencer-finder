import { SUPABASE_URL } from "@/lib/env";

const supabase = SUPABASE_URL ? new URL(SUPABASE_URL) : null;
const live = supabase ? `${supabase.protocol === "https:" ? "wss" : "ws"}://${supabase.host}` : "";

/**
 * What a page may load. Scripts run only with this request's nonce, so injected ones do nothing.
 * Inline styles stay allowed: React and the toast library use them, and they cannot run code.
 */
export const contentSecurityPolicy = (nonce: string) => [
  "default-src 'self'",
  `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${supabase?.origin ?? ""}`,
  "font-src 'self'",
  `connect-src 'self' ${live}`,
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self' https://checkout.stripe.com https://billing.stripe.com",
  "object-src 'none'",
].join("; ");
