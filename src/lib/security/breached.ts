import "server-only";
import { createHash } from "node:crypto";
import { passwordProblem } from "./password";

/**
 * Looks the password up in the public list of leaked passwords (haveibeenpwned.com).
 * Only the first five characters of its SHA-1 hash leave the server, which matches hundreds of unrelated
 * passwords, so the service learns neither the password nor who is asking.
 * If the service does not answer, registration goes on: the other rules still apply.
 */
export async function isBreached(password: string): Promise<boolean> {
  const hash = createHash("sha1").update(password).digest("hex").toUpperCase();
  try {
    const response = await fetch(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, {
      headers: { "Add-Padding": "true" }, cache: "no-store", signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) throw new Error(`status ${response.status}`);
    return (await response.text()).split("\n").some((line) => {
      const [suffix, count] = line.trim().split(":");
      return suffix === hash.slice(5) && Number(count) > 0; // padding lines have a count of 0
    });
  } catch (cause) {
    console.warn("leaked password list unavailable", cause instanceof Error ? cause.message : cause);
    return false;
  }
}

/** Every rule for a new password. `personal` holds the person's names and email. Returns an error key or null. */
export async function refuseNewPassword(password: string, personal: string[]) {
  return passwordProblem(password, personal) ?? ((await isBreached(password)) ? "password_breached" as const : null);
}
