import { average, expiry, ProviderError, rate, requestJson, type AccountStats, type SocialProvider, type Tokens } from "./types";

const API = "https://open.tiktokapis.com/v2";
const SCOPES = "user.info.basic,user.info.profile,user.info.stats,video.list";

type TokenResponse = { access_token?: string; refresh_token?: string; expires_in?: number; scope?: string };
type User = { data?: { user?: { open_id: string; username?: string; display_name?: string; profile_deep_link?: string; follower_count?: number } } };
type Videos = { data?: { videos?: { view_count?: number; like_count?: number; comment_count?: number; share_count?: number }[] } };

async function token(params: Record<string, string>): Promise<Tokens> {
  const r = await requestJson<TokenResponse>(`${API}/oauth/token/`, {
    method: "POST", body: new URLSearchParams({ client_key: process.env.TIKTOK_CLIENT_KEY!, client_secret: process.env.TIKTOK_CLIENT_SECRET!, ...params }),
  });
  if (!r.access_token) throw new ProviderError("TikTok did not return a token"); // errors arrive with status 200
  return { accessToken: r.access_token, refreshToken: r.refresh_token ?? null, expiresAt: expiry(r.expires_in), scopes: r.scope?.split(",") ?? [] };
}

/** Averages cover the latest public videos (up to 20). Engagement = (likes + comments + shares) / views. */
export function tiktokStats(profile: User, list: Videos): AccountStats {
  const user = profile.data?.user;
  if (!user) throw new ProviderError("TikTok returned no profile");
  const handle = user.username ?? user.display_name ?? user.open_id;
  const videos = list.data?.videos ?? [];
  const views = videos.map((v) => v.view_count ?? 0);
  const interactions = videos.reduce((sum, v) => sum + (v.like_count ?? 0) + (v.comment_count ?? 0) + (v.share_count ?? 0), 0);
  return {
    externalId: user.open_id, handle,
    url: user.username ? `https://www.tiktok.com/@${user.username}` : (user.profile_deep_link ?? "https://www.tiktok.com/"),
    followers: user.follower_count ?? null, avgViews: average(views), engagementRate: rate(interactions, views.reduce((a, b) => a + b, 0)),
  };
}

export const tiktok: SocialProvider = {
  platform: "tiktok",
  isConfigured: () => Boolean(process.env.TIKTOK_CLIENT_KEY && process.env.TIKTOK_CLIENT_SECRET),
  authorizeUrl: ({ state, redirectUri }) =>
    `https://www.tiktok.com/v2/auth/authorize/?${new URLSearchParams({ client_key: process.env.TIKTOK_CLIENT_KEY!, scope: SCOPES, response_type: "code", redirect_uri: redirectUri, state })}`,
  exchangeCode: ({ code, redirectUri }) => token({ grant_type: "authorization_code", code, redirect_uri: redirectUri }),
  refresh: (tokens) => token({ grant_type: "refresh_token", refresh_token: tokens.refreshToken ?? "" }),
  async fetchAccount(accessToken) {
    const headers = { authorization: `Bearer ${accessToken}`, "content-type": "application/json" };
    const profile = await requestJson<User>(`${API}/user/info/?fields=open_id,username,display_name,profile_deep_link,follower_count`, { headers });
    const videos = await requestJson<Videos>(`${API}/video/list/?fields=view_count,like_count,comment_count,share_count`, { method: "POST", headers, body: JSON.stringify({ max_count: 20 }) })
      .catch(() => ({})); // the creator may refuse the video.list permission
    return tiktokStats(profile, videos);
  },
};
