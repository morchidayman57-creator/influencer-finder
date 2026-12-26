import type { Platform } from "@/lib/constants";

export type Tokens = { accessToken: string; refreshToken: string | null; expiresAt: Date | null; scopes: string[] };

/** Only what the platform itself returned. Anything it did not return stays null; it is never estimated. */
export type AccountStats = {
  externalId: string; handle: string; url: string;
  followers: number | null; avgViews: number | null; engagementRate: number | null;
};

/** To add a network: implement this, register it in ./index.ts and add a value to the social_platform enum. */
export interface SocialProvider {
  platform: Platform;
  isConfigured(): boolean;
  authorizeUrl(input: { state: string; redirectUri: string; codeChallenge: string }): string;
  exchangeCode(input: { code: string; redirectUri: string; codeVerifier: string }): Promise<Tokens>;
  refresh(tokens: Tokens): Promise<Tokens>;
  fetchAccount(accessToken: string): Promise<AccountStats>;
}

export class ProviderError extends Error {}

export async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  const body: unknown = await response.json().catch(() => null);
  // The body can echo credentials, so only the host and status are kept.
  if (!response.ok || body === null) throw new ProviderError(`${new URL(url).host} answered ${response.status}`);
  return body as T;
}

export const expiry = (seconds: number | undefined) => (seconds ? new Date(Date.now() + seconds * 1000) : null);
export const average = (values: number[]) => (values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null);
export const rate = (interactions: number, base: number) => (base > 0 ? Math.min(100, Math.round((interactions / base) * 10_000) / 100) : null);
