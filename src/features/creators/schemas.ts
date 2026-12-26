import { z } from "zod";
import { CATEGORIES, CONTACT_PREFERENCES, LANGUAGES, PLATFORMS, type Platform } from "@/lib/constants";
import { country, currency, normaliseUrl, optionalAmount, optionalCount, optionalText, optionalUrl } from "@/lib/validation/fields";

export const creatorProfileSchema = z.object({
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9_.]{2,29}$/, "username_invalid"),
  display_name: z.string().trim().min(2, "too_short").max(80, "too_long"),
  bio: z.string().trim().min(20, "bio_short").max(1000, "too_long"),
  country,
  languages: z.array(z.enum(LANGUAGES)).max(12, "too_many_items").default([]),
  categories: z.array(z.enum(CATEGORIES)).max(5, "too_many_items").default([]).refine((v) => v.length > 0, "category_required"),
  contact_preference: z.enum(CONTACT_PREFERENCES),
  price_min: optionalAmount, price_max: optionalAmount, currency,
}).refine((v) => v.price_min === null || v.price_max === null || v.price_min <= v.price_max, { path: ["price_max"], error: "price_range" });

const HOSTS: Record<Platform, RegExp> = { tiktok: /(^|\.)tiktok\.com$/, instagram: /(^|\.)instagram\.com$/, youtube: /(^|\.)(youtube\.com|youtu\.be)$/ };
const PROFILE_URL: Record<Platform, (handle: string) => string> = {
  tiktok: (h) => `https://www.tiktok.com/@${h}`, instagram: (h) => `https://www.instagram.com/${h}/`, youtube: (h) => `https://www.youtube.com/@${h}`,
};

export const socialAccountSchema = z.object({
  platform: z.enum(PLATFORMS, { error: "required" }),
  handle: z.string().trim().transform((v) => v.replace(/^@/, "")).pipe(z.string().min(1, "required").max(100, "too_long").regex(/^[\p{L}\p{N}._-]+$/u, "handle_invalid")),
  url: z.string().trim().max(290, "too_long").optional(),
  followers: optionalCount, avg_views: optionalCount,
  engagement_rate: optionalAmount.refine((v) => v === null || v <= 100, "percent_invalid"),
}).transform((value, ctx) => {
  const url = value.url ? normaliseUrl(value.url) : PROFILE_URL[value.platform](encodeURIComponent(value.handle));
  if (!url || !HOSTS[value.platform].test(new URL(url).hostname)) {
    ctx.addIssue({ code: "custom", path: ["url"], message: "social_url_invalid" });
    return z.NEVER;
  }
  return { ...value, url };
});

export const portfolioSchema = z.object({ title: z.string().trim().min(1, "required").max(120, "too_long"), description: optionalText(500), url: optionalUrl });
