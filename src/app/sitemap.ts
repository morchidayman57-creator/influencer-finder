import { createClient } from "@supabase/supabase-js";
import type { MetadataRoute } from "next";
import { isSupabaseConfigured, SITE_URL, SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";
import type { Database } from "@/types/database";

export const revalidate = 3600;

const entry = (path: string, lastModified?: string): MetadataRoute.Sitemap[number] => ({
  url: SITE_URL + path, lastModified, alternates: { languages: { en: SITE_URL + path, fr: `${SITE_URL}/fr${path === "/" ? "" : path}` } },
});

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ["/", "/explore", "/pricing", "/how-it-works", "/about", "/contact", "/privacy", "/terms"].map((p) => entry(p));
  if (!isSupabaseConfigured) return pages;
  // Anonymous client: only profiles that visitors can see, without demo profiles.
  const { data } = await createClient<Database>(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } })
    .from("creator_profiles").select("username, updated_at").eq("is_visible", true).eq("is_demo", false).order("updated_at", { ascending: false }).limit(5000);
  return [...pages, ...(data ?? []).map((c) => entry(`/creators/${c.username}`, c.updated_at))];
}
