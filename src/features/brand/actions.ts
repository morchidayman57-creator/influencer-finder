"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { databaseFailure, failure, parseForm, success, type ActionState } from "@/lib/action";
import { requireType } from "@/lib/auth";
import { COMPANY_SIZES, INDUSTRIES, PLATFORMS } from "@/lib/constants";
import { rateLimit } from "@/lib/security/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { removeImage, storeImage } from "@/lib/uploads";
import { country, email, optionalText, optionalUrl, parsePhone } from "@/lib/validation/fields";

const refresh = () => revalidatePath("/[locale]/dashboard/brand", "layout");

const brandSchema = z.object({
  company_name: z.string().trim().min(2, "too_short").max(120, "too_long"),
  website: optionalUrl, country,
  industry: z.enum(INDUSTRIES).or(z.literal("").transform(() => null)),
  company_size: z.enum(COMPANY_SIZES).or(z.literal("").transform(() => null)),
  description: optionalText(1500),
  contact_email: z.literal("").transform(() => null).or(email),
  contact_phone: z.string().max(30, "too_long").optional(),
  preferred_platforms: z.array(z.enum(PLATFORMS)).default([]),
});

export async function updateBrandProfile(_: ActionState, form: FormData): Promise<ActionState> {
  const account = await requireType("brand");
  const { data, failed } = parseForm(brandSchema, form);
  if (failed) return failed;
  const phone = parsePhone(data.contact_phone, data.country);
  if ("error" in phone) return failure("check_fields", { contact_phone: phone.error });
  const { error } = await (await createClient()).from("brand_profiles").update({ ...data, contact_phone: phone.phone }).eq("user_id", account.id);
  if (error) return databaseFailure(error);
  refresh();
  return success();
}

export async function updateLogo(_: ActionState, form: FormData): Promise<ActionState> {
  const account = await requireType("brand");
  if (!(await rateLimit("upload", 30, 3600, account.id))) return failure("rate_limited");
  const image = await storeImage("logos", account.id, form.get("image"), 600);
  if (image.error) return failure(image.error);
  const db = await createClient();
  const { data: before } = await db.from("brand_profiles").select("logo_path").eq("user_id", account.id).single();
  const { error } = await db.from("brand_profiles").update({ logo_path: image.path }).eq("user_id", account.id);
  if (error) { await removeImage("logos", image.path); return databaseFailure(error); }
  await removeImage("logos", before?.logo_path);
  refresh();
  return success();
}

export async function inviteTeamMember(_: ActionState, form: FormData): Promise<ActionState> {
  await requireType("brand");
  const { data, failed } = parseForm(z.object({ email, role: z.enum(["viewer", "editor"]) }), form);
  if (failed) return failed;
  const { error } = await (await createClient()).rpc("invite_team_member", { p_email: data.email, p_role: data.role });
  if (error) return databaseFailure(error);
  refresh();
  return success();
}

export async function acceptInvitation(_: ActionState, form: FormData): Promise<ActionState> {
  await requireType("brand");
  const { error } = await (await createClient()).rpc("accept_team_invitation", { p_id: String(form.get("id")) });
  if (error) return databaseFailure(error);
  refresh();
  return success();
}

/** Removes a teammate, leaves a team or declines an invitation: the policy allows exactly those three. */
export async function removeTeamMember(_: ActionState, form: FormData): Promise<ActionState> {
  await requireType("brand");
  const { data, error } = await (await createClient()).from("brand_team_members").delete().eq("id", String(form.get("id"))).select("id");
  if (error) return databaseFailure(error);
  if (!data.length) return failure("not_found");
  refresh();
  return success();
}
