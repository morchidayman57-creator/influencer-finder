"use server";

import { getLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { databaseFailure, failure, parseForm, success, type ActionState } from "@/lib/action";
import { getAccount, requireAccount } from "@/lib/auth";
import { SITE_URL } from "@/lib/env";
import { rateLimit } from "@/lib/security/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { country, currency, email, name, parsePhone, password } from "@/lib/validation/fields";
import { deleteAccount } from "./delete-account";

export async function saveLocale(locale: string) {
  const account = await getAccount();
  if (!account || !hasLocale(routing.locales, locale)) return;
  await (await createClient()).from("profiles").update({ preferred_locale: locale }).eq("id", account.id);
}

const detailsSchema = z.object({
  first_name: name, last_name: name, country, currency, phone: z.string().max(30, "too_long").optional(),
  timezone: z.string().refine((v) => v === "UTC" || Intl.supportedValuesOf("timeZone").includes(v), "required"),
});

export async function updateDetails(_: ActionState, form: FormData): Promise<ActionState> {
  const account = await requireAccount();
  const { data, failed } = parseForm(detailsSchema, form);
  if (failed) return failed;
  const phone = parsePhone(data.phone, data.country);
  if ("error" in phone) return failure("check_fields", { phone: phone.error });
  const { error } = await (await createClient()).from("profiles").update({ ...data, phone: phone.phone }).eq("id", account.id);
  if (error) return databaseFailure(error);
  revalidatePath("/[locale]/dashboard", "layout");
  return success();
}

/** Confirms that the person at the keyboard knows the password before a sensitive change. */
async function passwordIsCorrect(address: string, value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !value || !(await rateLimit("confirm-password", 10, 900, address))) return false;
  return !(await (await createClient()).auth.signInWithPassword({ email: address, password: value })).error;
}

export async function changeEmail(_: ActionState, form: FormData): Promise<ActionState> {
  const account = await requireAccount();
  const { data, failed } = parseForm(z.object({ email, current_password: z.string() }), form);
  if (failed) return failed;
  if (!(await passwordIsCorrect(account.email, data.current_password))) return failure("check_fields", { current_password: "wrong_password" });
  const { error } = await (await createClient()).auth.updateUser({ email: data.email }, { emailRedirectTo: `${SITE_URL}/auth/confirm?next=/dashboard` });
  if (error && error.code !== "email_exists") return failure("unexpected");
  return success();
}

export async function changePassword(_: ActionState, form: FormData): Promise<ActionState> {
  const account = await requireAccount();
  const { data, failed } = parseForm(z.object({ current_password: z.string(), password }), form);
  if (failed) return failed;
  if (!(await passwordIsCorrect(account.email, data.current_password))) return failure("check_fields", { current_password: "wrong_password" });
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: data.password });
  if (error) return failure(error.code === "same_password" ? "same_password" : "unexpected");
  await supabase.auth.signOut({ scope: "others" });
  return success();
}

export async function deleteOwnAccount(_: ActionState, form: FormData): Promise<ActionState> {
  const account = await requireAccount();
  if (!(await passwordIsCorrect(account.email, form.get("current_password")))) return failure("check_fields", { current_password: "wrong_password" });
  const error = await deleteAccount(account.id);
  if (error) return failure(error);
  await (await createClient()).auth.signOut({ scope: "local" });
  return redirect({ href: "/login?deleted=1", locale: await getLocale() });
}
