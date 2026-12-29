import "server-only";
import { randomBytes } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { sha256 } from "./crypto";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I, O, 0 or 1
/** 16 random characters are 80 bits, so a plain hash is enough to store. */
export const newCode = () => Array.from(randomBytes(16), (b) => ALPHABET[b & 31]).join("").replace(/(.{4})(?!$)/g, "$1-");
export const hashCode = (code: string) => sha256(code.toUpperCase().replace(/[^A-Z0-9]/g, ""));

/** Replaces the person's recovery codes. They can be shown only now. Returns null if they were not saved. */
export async function issueRecoveryCodes(userId: string): Promise<string[] | null> {
  const codes = Array.from({ length: 8 }, newCode);
  const result = await createAdminClient()?.rpc("save_recovery_codes", { p_user: userId, p_hashes: codes.map(hashCode) });
  if (result && !result.error) return codes;
  console.error("recovery codes not saved", result?.error?.message ?? "no secret key");
  return null;
}

export async function redeemRecoveryCode(userId: string, code: string): Promise<boolean> {
  const result = await createAdminClient()?.rpc("use_recovery_code", { p_user: userId, p_hash: hashCode(code) });
  return result?.data === true;
}
