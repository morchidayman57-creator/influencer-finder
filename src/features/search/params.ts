import { z } from "zod";
import { CATEGORIES, CURRENCIES, FOLLOWER_RANGE_KEYS, PLATFORMS, SORTS } from "@/lib/constants";

const amount = z.coerce.number().min(0).max(100_000_000);

/** Everything here comes from the address bar, so anything invalid is dropped rather than reported. */
const schema = z.object({
  q: z.string().trim().min(1).max(100).optional().catch(undefined),
  platform: z.enum(PLATFORMS).optional().catch(undefined),
  country: z.string().regex(/^[A-Z]{2}$/).optional().catch(undefined),
  language: z.string().regex(/^[a-z]{2}$/).optional().catch(undefined),
  category: z.enum(CATEGORIES).optional().catch(undefined),
  followers: z.enum(FOLLOWER_RANGE_KEYS).optional().catch(undefined),
  minBudget: amount.optional().catch(undefined),
  maxBudget: amount.optional().catch(undefined),
  currency: z.enum(CURRENCIES).catch("EUR"),
  engagement: z.coerce.number().min(0).max(100).optional().catch(undefined),
  views: z.coerce.number().int().min(0).optional().catch(undefined),
  verified: z.literal("true").optional().catch(undefined),
  sort: z.enum(SORTS).catch("relevant"),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
});
export type SearchFilters = z.output<typeof schema>;

export function parseSearch(params: Record<string, string | string[] | undefined>): SearchFilters {
  const flat = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]).filter(([, v]) => v !== "" && v !== undefined));
  return schema.parse(flat);
}

/** The inverse of parseSearch, without defaults or the page number. */
export function toQuery(filters: SearchFilters): Record<string, string> {
  const { page: _page, currency, sort, ...rest } = filters;
  const query: Record<string, string> = {};
  for (const [key, value] of Object.entries(rest)) if (value !== undefined) query[key] = String(value);
  if (sort !== "relevant") query.sort = sort;
  if (currency !== "EUR") query.currency = currency;
  return query;
}

export const activeFilterCount = (f: SearchFilters) =>
  Object.keys(toQuery(f)).filter((k) => !["q", "sort", "currency"].includes(k)).length;
