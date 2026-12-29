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
import { refuseNewPassword } from "@/lib/security/breached";
import { passwordIsCorrect } from "@/lib/security/confirm-password";
import { createAdminClient } from "@/lib/supabase/admin";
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
  if (data.password === data.current_password) return failure("check_fields", { password: "same_password" });
  const refused = await refuseNewPassword(data.password, [account.profile.first_name, account.profile.last_name, account.email]);
  if (refused) return failure("check_fields", { password: refused });
  const admin = createAdminClient();
  if (!admin) return failure("service_unavailable");
  // The current password was checked above, so the change does not depend on how old this session is.
  const { error } = await admin.auth.admin.updateUserById(account.id, { password: data.password });
  if (error) { console.error("password change failed", error.code); return failure(error.code === "weak_password" ? "password_weak" : "unexpected"); }
  await (await createClient()).auth.signOut({ scope: "others" });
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
