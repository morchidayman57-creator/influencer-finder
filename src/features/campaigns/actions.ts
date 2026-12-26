"use server";

import { getLocale } from "next-intl/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import { databaseFailure, failure, parseForm, success, type ActionState } from "@/lib/action";
import { requireType } from "@/lib/auth";
import { CAMPAIGN_STATUSES, COUNTRIES, PLATFORMS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { currency, isoDate, optionalAmount, optionalText } from "@/lib/validation/fields";

const optionalDate = z.literal("").transform(() => null).or(isoDate);
const schema = z.object({
  name: z.string().trim().min(2, "too_short").max(120, "too_long"),
  description: optionalText(3000), budget: optionalAmount, currency,
  start_date: optionalDate, end_date: optionalDate,
  target_countries: z.array(z.string().refine((v) => COUNTRIES.includes(v), "required")).max(50, "too_many_items").default([]),
  target_audience: optionalText(500),
  platforms: z.array(z.enum(PLATFORMS)).default([]),
  status: z.enum(CAMPAIGN_STATUSES),
}).refine((v) => !v.start_date || !v.end_date || v.start_date <= v.end_date, { path: ["end_date"], error: "date_order" });

const refresh = () => revalidatePath("/[locale]/dashboard/brand/campaigns", "layout");

export async function saveCampaign(_: ActionState, form: FormData): Promise<ActionState> {
  const account = await requireType("brand");
  const { data, failed } = parseForm(schema, form);
  if (failed) return failed;
  const db = await createClient();
  const id = z.uuid().safeParse(form.get("id"));
  if (id.success) {
    const { data: rows, error } = await db.from("campaigns").update(data).eq("id", id.data).select("id");
    if (error) return databaseFailure(error);
    if (!rows.length) return failure("forbidden");
    refresh();
    return success();
  }
  const { data: row, error } = await db.from("campaigns").insert({ ...data, brand_id: account.id }).select("id").single();
  if (error) return databaseFailure(error);
  refresh();
  return redirect({ href: `/dashboard/brand/campaigns/${row.id}`, locale: await getLocale() });
}

export async function archiveCampaign(_: ActionState, form: FormData): Promise<ActionState> {
  await requireType("brand");
  const { data, error } = await (await createClient()).from("campaigns").update({ status: "archived" }).eq("id", String(form.get("id"))).select("id");
  if (error) return databaseFailure(error);
  if (!data.length) return failure("forbidden");
  refresh();
  return success();
}

export async function addCampaignCreator(_: ActionState, form: FormData): Promise<ActionState> {
  await requireType("brand");
  const { data, failed } = parseForm(z.object({ campaign: z.uuid(), creator: z.uuid("required") }), form);
  if (failed) return failed;
  const { error } = await (await createClient()).from("campaign_creators").insert({ campaign_id: data.campaign, creator_id: data.creator });
  if (error) return databaseFailure(error);
  refresh();
  return success();
}

export async function removeCampaignCreator(_: ActionState, form: FormData): Promise<ActionState> {
  await requireType("brand");
  const { error } = await (await createClient()).from("campaign_creators").delete().eq("campaign_id", String(form.get("campaign"))).eq("creator_id", String(form.get("creator")));
  if (error) return databaseFailure(error);
  refresh();
  return success();
}
