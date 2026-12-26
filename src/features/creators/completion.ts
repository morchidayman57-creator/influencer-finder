export const COMPLETION_KEYS = ["photo", "username", "displayName", "bio", "languages", "categories", "price", "social", "portfolio"] as const;
export type CompletionKey = (typeof COMPLETION_KEYS)[number];
/** The database refuses to publish a profile without these. */
export const REQUIRED_KEYS: readonly CompletionKey[] = ["username", "displayName", "bio", "categories", "social"];

type Input = { avatar_path: string | null; username: string | null; display_name: string | null; bio: string | null; languages: string[]; price_min: number | null; categories: unknown[]; social_accounts: unknown[]; portfolio_items: unknown[] };

export function profileCompletion(p: Input) {
  const done: Record<CompletionKey, boolean> = {
    photo: Boolean(p.avatar_path), username: Boolean(p.username), displayName: Boolean(p.display_name), bio: (p.bio?.length ?? 0) >= 20,
    languages: p.languages.length > 0, categories: p.categories.length > 0, price: p.price_min !== null, social: p.social_accounts.length > 0, portfolio: p.portfolio_items.length > 0,
  };
  const missing = COMPLETION_KEYS.filter((k) => !done[k]);
  return { percent: Math.round(((COMPLETION_KEYS.length - missing.length) / COMPLETION_KEYS.length) * 100), missing, canPublish: REQUIRED_KEYS.every((k) => done[k]) };
}
