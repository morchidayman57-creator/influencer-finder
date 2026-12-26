"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { databaseFailure, failure, success, type ActionState } from "@/lib/action";
import { getAccount } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function setFavorite(creatorId: string, saved: boolean): Promise<ActionState> {
  const account = await getAccount();
  if (!account || !z.uuid().safeParse(creatorId).success) return failure("forbidden");
  const supabase = await createClient();
  const { error } = saved
    ? await supabase.from("favorites").insert({ brand_id: account.id, creator_id: creatorId })
    : await supabase.from("favorites").delete().eq("brand_id", account.id).eq("creator_id", creatorId);
  if (error && error.code !== "23505") return databaseFailure(error); // already saved is fine
  revalidatePath("/[locale]/dashboard/brand", "layout");
  return success();
}
