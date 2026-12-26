"use server";

import { getLocale } from "next-intl/server";
import { revalidatePath } from "next/cache";
import { redirect } from "@/i18n/navigation";
import { databaseFailure, failure, parseForm, success, type ActionState } from "@/lib/action";
import { requireAccount, requireType } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { proposalSchema, responseSchema, reviewSchema, revisionSchema } from "./schemas";

const refresh = () => revalidatePath("/[locale]/dashboard", "layout");

export async function sendProposal(_: ActionState, form: FormData): Promise<ActionState> {
  const account = await requireType("brand");
  const { data, failed } = parseForm(proposalSchema, form);
  if (failed) return failed;
  const { data: row, error } = await (await createClient()).from("collaboration_requests").insert({ ...data, brand_id: account.id }).select("id").single();
  if (error) return databaseFailure(error);
  refresh();
  return redirect({ href: `/dashboard/brand/collaborations/${row.id}`, locale: await getLocale() });
}

export async function respondToProposal(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAccount();
  const { data, failed } = parseForm(responseSchema, form);
  if (failed) return failed;
  if (data.action === "request_changes" && !data.note) return failure("check_fields", { note: "note_required" });
  const { error } = await (await createClient()).rpc("respond_to_collaboration", { p_request: data.id, p_action: data.action, p_seen: data.seen, p_note: data.note ?? undefined });
  if (error) return databaseFailure(error);
  refresh();
  return success();
}

export async function reviseProposal(_: ActionState, form: FormData): Promise<ActionState> {
  await requireType("brand");
  const { data, failed } = parseForm(revisionSchema, form);
  if (failed) return failed;
  const { error } = await (await createClient()).rpc("revise_collaboration", {
    p_request: data.id, p_description: data.description, p_budget: data.budget, p_currency: data.currency, p_deliverables: data.deliverables,
    p_deadline: data.deadline, p_additional_info: data.additional_info ?? undefined, p_note: data.note ?? undefined,
  });
  if (error) return databaseFailure(error);
  refresh();
  return success();
}

export async function submitReview(_: ActionState, form: FormData): Promise<ActionState> {
  const account = await requireAccount();
  const { data, failed } = parseForm(reviewSchema, form);
  if (failed) return failed;
  // The database replaces reviewee_id with the other party of a completed collaboration.
  const { error } = await (await createClient()).from("reviews").insert({ ...data, reviewer_id: account.id, reviewee_id: account.id });
  if (error) return databaseFailure(error, "already_reviewed");
  refresh();
  return success();
}
