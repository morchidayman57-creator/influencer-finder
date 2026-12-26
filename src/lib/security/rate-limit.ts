import "server-only";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { hmac } from "./crypto";

const memory = new Map<string, { count: number; reset: number }>();

function consumeInMemory(key: string, max: number, seconds: number): boolean {
  const now = Date.now();
  if (memory.size > 10_000) for (const [k, v] of memory) if (v.reset < now) memory.delete(k);
  const entry = memory.get(key);
  if (!entry || entry.reset < now) {
    memory.set(key, { count: 1, reset: now + seconds * 1000 });
    return true;
  }
  entry.count += 1;
  return entry.count <= max;
}

/** Vercel sets x-forwarded-for itself. Behind another host, make sure clients cannot forge it. */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

/** Addresses are stored only as keyed hashes. */
export async function hashedVisitor(extra = ""): Promise<string> {
  const h = await headers();
  return hmac(`${await clientIp()}|${h.get("user-agent") ?? ""}|${extra}`, process.env.SUPABASE_SECRET_KEY ?? "local");
}

/** Returns false once `max` hits were made in the window. Shared between instances through the database. */
export async function rateLimit(name: string, max: number, seconds: number, subject?: string): Promise<boolean> {
  const key = `${name}:${hmac(subject ?? (await clientIp()), process.env.SUPABASE_SECRET_KEY ?? "local")}`;
  const admin = createAdminClient();
  if (admin) {
    const { data, error } = await admin.rpc("consume_rate_limit", { p_key: key, p_max: max, p_window_seconds: seconds });
    if (!error) return data === true;
    console.error("rate limit store unavailable", error.message);
  }
  return consumeInMemory(key, max, seconds);
}
