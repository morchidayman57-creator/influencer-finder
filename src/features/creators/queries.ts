import "server-only";
import { cache } from "react";
import type { SearchFilters } from "@/features/search/params";
import { getAccount } from "@/lib/auth";
import { FOLLOWER_RANGES, type Category, type Platform, type VerificationStatus } from "@/lib/constants";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export const PAGE_SIZE = 12;

export type CreatorSummary = {
  user_id: string; username: string; display_name: string; bio: string | null; country: string; languages: string[];
  avatar_path: string | null; price_min: number | null; price_max: number | null; currency: string; is_demo: boolean;
  created_at: string; categories: Category[];
  socials: { platform: Platform; handle: string; followers: number | null; avg_views: number | null; engagement_rate: number | null; verification_status: VerificationStatus }[];
};

export async function searchCreators(filters: SearchFilters, pageSize = PAGE_SIZE): Promise<{ creators: CreatorSummary[]; total: number; failed?: boolean }> {
  if (!isSupabaseConfigured) return { creators: [], total: 0, failed: true };
  const supabase = await createClient();
  const range = filters.followers ? FOLLOWER_RANGES[filters.followers] : undefined;
  const { data, error } = await supabase.rpc("search_creators", {
    p_query: filters.q, p_platform: filters.platform, p_country: filters.country, p_language: filters.language, p_category: filters.category,
    p_min_followers: range?.[0], p_max_followers: range?.[1] ?? undefined,
    p_min_budget: filters.minBudget, p_max_budget: filters.maxBudget, p_currency: filters.currency,
    p_min_engagement: filters.engagement, p_min_views: filters.views, p_verified_only: filters.verified === "true",
    p_sort: filters.sort, p_page: filters.page, p_page_size: pageSize,
  });
  if (error) {
    console.error("search failed", error.code, error.message);
    return { creators: [], total: 0, failed: true };
  }
  return { creators: data as unknown as CreatorSummary[], total: data[0]?.total_count ?? 0 };
}

export async function getFeaturedCreators() {
  return (await searchCreators({ sort: "relevant", currency: "EUR", page: 1 }, 4)).creators;
}

export async function getPlatformStats() {
  if (!isSupabaseConfigured) return null;
  const { data } = await (await createClient()).rpc("platform_stats");
  return data as { creators: number; countries: number } | null;
}

/** Ids the signed-in brand has saved, or null for anyone who cannot save creators. */
export const getSavedIds = cache(async () => {
  const account = await getAccount();
  if (account?.profile.account_type !== "brand") return null;
  const { data } = await (await createClient()).from("favorites").select("creator_id");
  return new Set((data ?? []).map((f) => f.creator_id));
});

export const getCreator = cache(async (username: string) => {
  if (!isSupabaseConfigured || !/^[a-z0-9][a-z0-9_.]{2,29}$/.test(username)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("creator_profiles")
    .select("*, creator_categories(categories(slug, sort_order)), social_accounts(*), portfolio_items(*)")
    .eq("username", username).maybeSingle();
  if (!data) return null;
  const { data: reviews } = await supabase.rpc("creator_reviews", { p_creator: data.user_id });
  return {
    ...data,
    categories: data.creator_categories.flatMap((c) => c.categories ?? []).sort((a, b) => a.sort_order - b.sort_order).map((c) => c.slug as Category),
    social_accounts: data.social_accounts.sort((a, b) => (b.followers ?? 0) - (a.followers ?? 0)),
    portfolio_items: data.portfolio_items.sort((a, b) => b.created_at.localeCompare(a.created_at)),
    reviews: reviews ?? [],
  };
});
