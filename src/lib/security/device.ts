import "server-only";
import { cookies, headers } from "next/headers";
import { SITE_URL } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { hmac } from "./crypto";

const BROWSERS: [RegExp, string][] = [[/Edg(A|iOS)?\//, "Edge"], [/OPR\//, "Opera"], [/SamsungBrowser\//, "Samsung Internet"], [/GSA\//, "Google"],
  [/(Firefox|FxiOS)\//, "Firefox"], [/(Chrome|CriOS)\//, "Chrome"], [/Safari\//, "Safari"]];
const SYSTEMS: [RegExp, string][] = [[/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Android/, "Android"], [/Windows/, "Windows"], [/Mac OS X/, "Mac"], [/CrOS/, "ChromeOS"], [/Linux/, "Linux"]];
const find = (list: [RegExp, string][], agent: string) => list.find(([pattern]) => pattern.test(agent))?.[1];

/** "Safari, iPhone". Names only, so it reads the same in every language. Null when nothing is recognised. */
export const deviceName = (agent: string | null | undefined): string | null =>
  [find(BROWSERS, agent ?? ""), find(SYSTEMS, agent ?? "")].filter(Boolean).join(", ") || null;

const COOKIE = "known_device";
/**
 * Remembers this browser for this account, and tells the owner when someone signs in from one that is new.
 * The cookie holds keyed hashes, so it reveals nothing about the accounts used on a shared computer.
 */
export async function rememberDevice(userId: string, { notify }: { notify: boolean }) {
  const store = await cookies();
  const mark = hmac(`device:${userId}`, process.env.SUPABASE_SECRET_KEY ?? "local");
  const known = (store.get(COOKIE)?.value ?? "").split(".").filter(Boolean);
  if (known.includes(mark)) return;
  store.set(COOKIE, [...known.slice(-4), mark].join("."), { httpOnly: true, secure: SITE_URL.startsWith("https://"), sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  if (!notify) return;
  const device = deviceName((await headers()).get("user-agent"));
  const result = await createAdminClient()?.from("notifications").insert({ user_id: userId, type: "security_sign_in", data: { device } });
  if (result?.error) console.error("sign-in notice not saved", result.error.message);
}
