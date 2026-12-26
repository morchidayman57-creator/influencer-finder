"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { deleteAccount } from "@/features/account/delete-account";
import { databaseFailure, failure, parseForm, success, type ActionState } from "@/lib/action";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// Every database function below checks admin membership again and writes the audit log itself.
const refresh = () => revalidatePath("/[locale]/admin", "layout");
const reason = z.string().trim().min(3, "reason_required").max(1000, "too_long");
const finish = (error: { message: string; code?: string } | null): ActionState => {
  if (error) return databaseFailure(error);
  refresh();
  return success();
};

export async function setUserStatus(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const { data, failed } = parseForm(z.object({ user: z.uuid(), status: z.enum(["active", "suspended"]), reason }), form);
  if (failed) return failed;
  return finish((await (await createClient()).rpc("admin_set_user_status", { p_user: data.user, p_status: data.status, p_reason: data.reason })).error);
}

export async function setModeration(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const { data, failed } = parseForm(z.object({ user: z.uuid(), status: z.enum(["visible", "hidden"]), reason }), form);
  if (failed) return failed;
  return finish((await (await createClient()).rpc("admin_set_creator_moderation", { p_user: data.user, p_status: data.status, p_reason: data.reason })).error);
}

export async function removeUser(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const { data, failed } = parseForm(z.object({ user: z.uuid(), reason }), form);
  if (failed) return failed;
  const db = await createClient();
  // Refuses administrators. Logs first: if the log cannot be written, nothing is deleted.
  const { error } = await db.rpc("admin_log", { p_action: "user.delete", p_target: data.user, p_metadata: { reason: data.reason } });
  if (error) return databaseFailure(error);
  const problem = await deleteAccount(data.user);
  if (problem) return failure(problem);
  refresh();
  return success();
}

export async function updateReport(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const { data, failed } = parseForm(z.object({ report: z.uuid(), status: z.enum(["reviewing", "resolved", "dismissed"]), note: z.string().trim().max(2000, "too_long").optional() }), form);
  if (failed) return failed;
  return finish((await (await createClient()).rpc("admin_update_report", { p_report: data.report, p_status: data.status, p_note: data.note })).error);
}

export async function hideReview(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  return finish((await (await createClient()).rpc("admin_set_review_hidden", { p_review: String(form.get("review")), p_hidden: form.get("hidden") === "true" })).error);
}

export async function grantPlan(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const { data, failed } = parseForm(z.object({ user: z.uuid(), plan: z.enum(["free", "pro", "business"]), until: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, "date_invalid") }), form);
  if (failed) return failed;
  return finish((await (await createClient()).rpc("admin_set_manual_plan", { p_user: data.user, p_plan: data.plan, p_until: data.until ? `${data.until}T23:59:59Z` : undefined })).error);
}

export async function closeSupport(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  return finish((await (await createClient()).from("support_requests").update({ status: form.get("status") === "open" ? "open" : "closed" }).eq("id", String(form.get("id")))).error);
}
