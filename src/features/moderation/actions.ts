"use server";

import { z } from "zod";
import { databaseFailure, parseForm, success, type ActionState } from "@/lib/action";
import { requireAccount } from "@/lib/auth";
import { REPORT_REASONS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  type: z.enum(["creator_profile", "brand_profile", "message", "review"]),
  target: z.uuid(),
  reason: z.enum(REPORT_REASONS, { error: "required" }),
  details: z.string().trim().max(2000, "too_long").optional(),
});

export async function submitReport(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAccount();
  const { data, failed } = parseForm(schema, form);
  if (failed) return failed;
  const { error } = await (await createClient()).rpc("submit_report", { p_type: data.type, p_target: data.target, p_reason: data.reason, p_details: data.details });
  return error ? databaseFailure(error) : success();
}
