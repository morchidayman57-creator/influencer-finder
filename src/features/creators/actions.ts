"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { databaseFailure, failure, parseForm, success, type ActionState } from "@/lib/action";
import { requireType } from "@/lib/auth";
import { rateLimit } from "@/lib/security/rate-limit";
import { getProvider } from "@/lib/social";
import { syncConnection } from "@/lib/social/sync";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { removeImage, storeImage } from "@/lib/uploads";
import { creatorProfileSchema, portfolioSchema, socialAccountSchema } from "./schemas";

const refresh = () => revalidatePath("/[locale]/dashboard/creator", "layout");

export async function updateCreatorProfile(_: ActionState, form: FormData): Promise<ActionState> {
  const account = await requireType("creator");
  const { data, failed } = parseForm(creatorProfileSchema, form);
  if (failed) return failed;
  const { categories, ...profile } = data;
  const db = await createClient();
  const { error } = await db.from("creator_profiles").update(profile).eq("user_id", account.id);
  if (error) return error.code === "23505" || error.message === "username_reserved" ? failure("check_fields", { username: "username_taken" }) : databaseFailure(error);

  const [{ data: all }, { data: current }] = await Promise.all([
    db.from("categories").select("id, slug"), db.from("creator_categories").select("category_id").eq("creator_id", account.id),
  ]);
  const wanted = (all ?? []).filter((c) => (categories as string[]).includes(c.slug)).map((c) => c.id);
  const had = (current ?? []).map((c) => c.category_id);
  const gone = had.filter((id) => !wanted.includes(id));
  const added = wanted.filter((id) => !had.includes(id));
  if (gone.length) {
    const { error: e } = await db.from("creator_categories").delete().eq("creator_id", account.id).in("category_id", gone);
    if (e) return databaseFailure(e);
  }
  if (added.length) {
    const { error: e } = await db.from("creator_categories").insert(added.map((category_id) => ({ creator_id: account.id, category_id })));
    if (e) return databaseFailure(e);
  }
  refresh();
  return success();
}

export async function setPublished(_: ActionState, form: FormData): Promise<ActionState> {
  const account = await requireType("creator");
  const { error } = await (await createClient()).from("creator_profiles").update({ is_published: form.get("published") === "true" }).eq("user_id", account.id);
  if (error) return databaseFailure(error);
  refresh();
  return success();
}

export async function updateAvatar(_: ActionState, form: FormData): Promise<ActionState> {
  const account = await requireType("creator");
  if (!(await rateLimit("upload", 30, 3600, account.id))) return failure("rate_limited");
  const image = await storeImage("avatars", account.id, form.get("image"));
  if (image.error) return failure(image.error);
  const db = await createClient();
  const { data: before } = await db.from("creator_profiles").select("avatar_path").eq("user_id", account.id).single();
  const { error } = await db.from("creator_profiles").update({ avatar_path: image.path }).eq("user_id", account.id);
  if (error) { await removeImage("avatars", image.path); return databaseFailure(error); }
  await removeImage("avatars", before?.avatar_path);
  refresh();
  return success();
}

export async function saveSocialAccount(_: ActionState, form: FormData): Promise<ActionState> {
  const account = await requireType("creator");
  const { data, failed } = parseForm(socialAccountSchema, form);
  if (failed) return failed;
  const id = z.uuid().safeParse(form.get("id"));
  const db = await createClient();
  const { error } = id.success
    ? await db.from("social_accounts").update(data).eq("id", id.data).eq("creator_id", account.id)
    : await db.from("social_accounts").insert({ ...data, creator_id: account.id });
  if (error) return databaseFailure(error, "social_duplicate");
  refresh();
  return success();
}

export async function removeSocialAccount(_: ActionState, form: FormData): Promise<ActionState> {
  const account = await requireType("creator");
  const { error } = await (await createClient()).from("social_accounts").delete().eq("id", String(form.get("id"))).eq("creator_id", account.id);
  if (error) return databaseFailure(error);
  refresh();
  return success();
}

export async function syncSocialAccount(_: ActionState, form: FormData): Promise<ActionState> {
  const account = await requireType("creator");
  if (!(await rateLimit("social-sync", 6, 3600, account.id))) return failure("rate_limited");
  const id = String(form.get("id"));
  const { data } = await (await createClient()).from("social_accounts").select("platform").eq("id", id).eq("creator_id", account.id).maybeSingle();
  const admin = createAdminClient();
  if (!data) return failure("not_found");
  if (!admin || !getProvider(data.platform)) return failure("social_not_configured");
  const error = await syncConnection(admin, id);
  if (error) return failure(error);
  refresh();
  return success();
}

export async function savePortfolioItem(_: ActionState, form: FormData): Promise<ActionState> {
  const account = await requireType("creator");
  const { data, failed } = parseForm(portfolioSchema, form);
  if (failed) return failed;
  const file = form.get("image");
  let image_path: string | undefined;
  if (file instanceof File && file.size > 0) {
    if (!(await rateLimit("upload", 30, 3600, account.id))) return failure("rate_limited");
    const image = await storeImage("portfolio", account.id, file, 1600);
    if (image.error) return failure(image.error);
    image_path = image.path;
  }
  const { error } = await (await createClient()).from("portfolio_items").insert({ ...data, image_path, creator_id: account.id });
  if (error) { await removeImage("portfolio", image_path); return databaseFailure(error); }
  refresh();
  return success();
}

export async function removePortfolioItem(_: ActionState, form: FormData): Promise<ActionState> {
  const account = await requireType("creator");
  const { data, error } = await (await createClient()).from("portfolio_items").delete().eq("id", String(form.get("id"))).eq("creator_id", account.id).select("image_path").maybeSingle();
  if (error) return databaseFailure(error);
  await removeImage("portfolio", data?.image_path);
  refresh();
  return success();
}
