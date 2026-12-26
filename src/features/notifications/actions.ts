"use server";

import { revalidatePath } from "next/cache";
import { databaseFailure, success, type ActionState } from "@/lib/action";
import { requireAccount } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function markAllRead(): Promise<ActionState> {
  const account = await requireAccount();
  const { error } = await (await createClient()).from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", account.id).is("read_at", null);
  if (error) return databaseFailure(error);
  revalidatePath("/[locale]/dashboard", "layout");
  return success();
}
