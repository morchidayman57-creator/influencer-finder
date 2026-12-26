import "server-only";
import { cache } from "react";
import type { Category } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";

export const getOwnCreator = cache(async (id: string) => {
  const { data, error } = await (await createClient()).from("creator_profiles")
    .select("*, creator_categories(categories(slug)), social_accounts(*), portfolio_items(*)").eq("user_id", id).single();
  if (error) throw new Error(`creator profile: ${error.message}`);
  return { ...data, categories: data.creator_categories.flatMap((c) => c.categories ?? []).map((c) => c.slug as Category) };
});
