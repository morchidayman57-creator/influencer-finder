"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { failure, parseForm, success, type ActionState } from "@/lib/action";
import { getLogin, requireAccount } from "@/lib/auth";
import { passwordIsCorrect } from "@/lib/security/confirm-password";
import { rateLimit } from "@/lib/security/rate-limit";
import { issueRecoveryCodes } from "@/lib/security/recovery-codes";
import { createClient } from "@/lib/supabase/server";
import { oneTimeCode } from "@/lib/validation/fields";

const refresh = () => revalidatePath("/[locale]/dashboard", "layout");
const wrongPassword = () => failure("check_fields", { current_password: "wrong_password" });

export type SetupState = ActionState & { setup?: { factor: string; qr: string; secret: string } };
export type CodesState = ActionState & { codes?: string[] };

/** Asks for the password first: a stranger at an open computer must not be able to lock the owner out. */
export async function startTwoStep(_: ActionState, form: FormData): Promise<SetupState> {
  const account = await requireAccount();
  if (account.twoStep) return failure("already_exists");
  if (!(await passwordIsCorrect(account.email, form.get("current_password")))) return wrongPassword();
  const { mfa } = (await createClient()).auth;
  const { data: factors } = await mfa.listFactors();
  for (const f of factors?.all ?? []) if (f.status !== "verified") await mfa.unenroll({ factorId: f.id }); // abandoned attempts
  const { data, error } = await mfa.enroll({ factorType: "totp", issuer: "Influencer Finder", friendlyName: "Authenticator" });
  if (error) { console.error("two-step setup failed", error.code, error.message); return failure("unexpected"); }
  return { ...success(), setup: { factor: data.id, qr: data.totp.qr_code, secret: data.totp.secret } };
}

/** The first code proves that the app is set up. From then on every sign-in needs one. */
export async function confirmTwoStep(_: ActionState, form: FormData): Promise<CodesState> {
  const account = await requireAccount();
  const { data, failed } = parseForm(z.object({ factor: z.uuid(), code: oneTimeCode }), form);
  if (failed) return failed;
  if (!(await rateLimit("second-step", 10, 900, account.id))) return failure("rate_limited");
  const { error } = await (await createClient()).auth.mfa.challengeAndVerify({ factorId: data.factor, code: data.code });
  if (error) return failure("check_fields", { code: "code_wrong" });
  const codes = await issueRecoveryCodes(account.id);
  refresh();
  return { ...success(), codes: codes ?? [] };
}

export async function renewRecoveryCodes(_: ActionState, form: FormData): Promise<CodesState> {
  const account = await requireAccount();
  if (!account.twoStep) return failure("forbidden");
  if (!(await passwordIsCorrect(account.email, form.get("current_password")))) return wrongPassword();
  const codes = await issueRecoveryCodes(account.id);
  return codes ? { ...success(), codes } : failure("service_unavailable");
}

export async function stopTwoStep(_: ActionState, form: FormData): Promise<ActionState> {
  const account = await requireAccount();
  if (!(await passwordIsCorrect(account.email, form.get("current_password")))) return wrongPassword();
  const supabase = await createClient();
  for (const factor of (await getLogin())?.factors ?? []) {
    const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
    if (error) { console.error("two-step removal failed", error.code, error.message); return failure("unexpected"); }
  }
  await supabase.auth.refreshSession(); // this session goes back to the ordinary level at once
  refresh();
  return success();
}

export async function endSession(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAccount();
  const { data, failed } = parseForm(z.object({ session: z.uuid() }), form);
  if (failed) return failed;
  const { error } = await (await createClient()).rpc("end_session", { p_id: data.session });
  if (error) return failure("unexpected");
  refresh();
  return success();
}

export async function endOtherSessions(): Promise<ActionState> {
  await requireAccount();
  const { error } = await (await createClient()).auth.signOut({ scope: "others" });
  if (error) return failure("unexpected");
  refresh();
  return success();
}
