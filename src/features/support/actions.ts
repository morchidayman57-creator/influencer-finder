"use server";

import { z } from "zod";
import { failure, parseForm, success, type ActionState } from "@/lib/action";
import { getAccount } from "@/lib/auth";
import { SUPPORT_TOPICS } from "@/lib/constants";
import { rateLimit } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { email } from "@/lib/validation/fields";

const schema = z.object({
  name: z.string().trim().min(1, "required").max(120, "too_long"), email, topic: z.enum(SUPPORT_TOPICS),
  message: z.string().trim().min(10, "too_short").max(4000, "too_long"),
  website: z.string().max(200).optional(), // hidden from people; only bots fill it in
});

export async function sendSupportRequest(_: ActionState, form: FormData): Promise<ActionState> {
  const { data, failed } = parseForm(schema, form);
  if (failed) return failed;
  if (data.website) return success();
  if (!(await rateLimit("support", 5, 3600))) return failure("rate_limited");
  const admin = createAdminClient();
  if (!admin) return failure("service_unavailable");
  const account = await getAccount();
  const { error } = await admin.from("support_requests").insert({ name: data.name, email: data.email, topic: data.topic, message: data.message, user_id: account?.id, priority: account?.plan === "business" });
  if (error) { console.error("support request failed", error.message); return failure("unexpected"); }
  return success();
}
