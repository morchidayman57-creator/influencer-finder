import { expiry, ProviderError, rate, requestJson, type AccountStats, type SocialProvider } from "./types";

const GRAPH = "https://graph.instagram.com";

type Me = { user_id?: string | number; username?: string; followers_count?: number };
type Media = { data?: { like_count?: number; comments_count?: number }[] };

/**
 * Engagement = average (likes + comments) per recent post / followers. Average views stay empty:
 * they need the separate "insights" permission, which this app does not request.
 */
export function instagramStats(me: Me, media: Media): AccountStats {
  if (!me.user_id || !me.username) throw new ProviderError("Instagram returned no profile");
  const posts = media.data ?? [];
  const perPost = posts.length ? posts.reduce((sum, p) => sum + (p.like_count ?? 0) + (p.comments_count ?? 0), 0) / posts.length : null;
  return {
    externalId: String(me.user_id), handle: me.username, url: `https://www.instagram.com/${me.username}/`,
    followers: me.followers_count ?? null, avgViews: null,
    engagementRate: perPost !== null && me.followers_count ? rate(perPost, me.followers_count) : null,
  };
}

export const instagram: SocialProvider = {
  platform: "instagram",
  isConfigured: () => Boolean(process.env.INSTAGRAM_APP_ID && process.env.INSTAGRAM_APP_SECRET),
  authorizeUrl: ({ state, redirectUri }) =>
    `https://www.instagram.com/oauth/authorize?${new URLSearchParams({ client_id: process.env.INSTAGRAM_APP_ID!, redirect_uri: redirectUri, response_type: "code", scope: "instagram_business_basic", state })}`,
  async exchangeCode({ code, redirectUri }) {
    const short = await requestJson<{ access_token?: string }>("https://api.instagram.com/oauth/access_token", {
      method: "POST", body: new URLSearchParams({ client_id: process.env.INSTAGRAM_APP_ID!, client_secret: process.env.INSTAGRAM_APP_SECRET!, grant_type: "authorization_code", redirect_uri: redirectUri, code }),
    });
    if (!short.access_token) throw new ProviderError("Instagram did not return a token");
    const long = await requestJson<{ access_token: string; expires_in?: number }>(`${GRAPH}/access_token?${new URLSearchParams({ grant_type: "ig_exchange_token", client_secret: process.env.INSTAGRAM_APP_SECRET!, access_token: short.access_token })}`);
    return { accessToken: long.access_token, refreshToken: null, expiresAt: expiry(long.expires_in), scopes: ["instagram_business_basic"] };
  },
  // Long-lived tokens last 60 days and renew themselves; there is no separate refresh token.
  async refresh(tokens) {
    const r = await requestJson<{ access_token: string; expires_in?: number }>(`${GRAPH}/refresh_access_token?${new URLSearchParams({ grant_type: "ig_refresh_token", access_token: tokens.accessToken })}`);
    return { ...tokens, accessToken: r.access_token, expiresAt: expiry(r.expires_in) };
  },
  async fetchAccount(accessToken) {
    const headers = { authorization: `Bearer ${accessToken}` };
    const me = await requestJson<Me>(`${GRAPH}/me?fields=user_id,username,followers_count`, { headers });
    const media = await requestJson<Media>(`${GRAPH}/me/media?fields=like_count,comments_count&limit=20`, { headers });
    return instagramStats(me, media);
  },
};
