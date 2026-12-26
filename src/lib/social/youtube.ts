import { average, expiry, ProviderError, rate, requestJson, type AccountStats, type SocialProvider, type Tokens } from "./types";

const API = "https://www.googleapis.com/youtube/v3";
const SCOPE = "https://www.googleapis.com/auth/youtube.readonly";

type TokenResponse = { access_token: string; refresh_token?: string; expires_in?: number; scope?: string };
type Channels = { items?: { id: string; snippet: { title: string; customUrl?: string }; statistics: { subscriberCount?: string; hiddenSubscriberCount?: boolean }; contentDetails: { relatedPlaylists: { uploads?: string } } }[] };
type Videos = { items?: { statistics: { viewCount?: string; likeCount?: string; commentCount?: string } }[] };

const token = (params: Record<string, string>) =>
  requestJson<TokenResponse>("https://oauth2.googleapis.com/token", {
    method: "POST", body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, ...params }),
  });

/** Averages cover the latest uploads (up to 20). Engagement = (likes + comments) / views. */
export function youtubeStats(channels: Channels, videos: Videos): AccountStats {
  const channel = channels.items?.[0];
  if (!channel) throw new ProviderError("This Google account has no YouTube channel");
  const stats = (videos.items ?? []).map((v) => v.statistics);
  const views = stats.map((s) => Number(s.viewCount ?? 0));
  const interactions = stats.reduce((sum, s) => sum + Number(s.likeCount ?? 0) + Number(s.commentCount ?? 0), 0);
  const handle = channel.snippet.customUrl?.replace(/^@/, "");
  return {
    externalId: channel.id, handle: handle ?? channel.snippet.title.slice(0, 100),
    url: handle ? `https://www.youtube.com/@${handle}` : `https://www.youtube.com/channel/${channel.id}`,
    followers: channel.statistics.hiddenSubscriberCount || channel.statistics.subscriberCount === undefined ? null : Number(channel.statistics.subscriberCount),
    avgViews: average(views), engagementRate: rate(interactions, views.reduce((a, b) => a + b, 0)),
  };
}

export const youtube: SocialProvider = {
  platform: "youtube",
  isConfigured: () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  authorizeUrl: ({ state, redirectUri, codeChallenge }) =>
    `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: redirectUri, response_type: "code", scope: SCOPE, state,
      access_type: "offline", prompt: "consent", code_challenge: codeChallenge, code_challenge_method: "S256",
    })}`,
  async exchangeCode({ code, redirectUri, codeVerifier }) {
    const r = await token({ grant_type: "authorization_code", code, redirect_uri: redirectUri, code_verifier: codeVerifier });
    return { accessToken: r.access_token, refreshToken: r.refresh_token ?? null, expiresAt: expiry(r.expires_in), scopes: r.scope?.split(" ") ?? [] };
  },
  async refresh(tokens: Tokens) {
    if (!tokens.refreshToken) throw new ProviderError("No refresh token");
    const r = await token({ grant_type: "refresh_token", refresh_token: tokens.refreshToken });
    return { ...tokens, accessToken: r.access_token, expiresAt: expiry(r.expires_in) };
  },
  async fetchAccount(accessToken) {
    const get = <T,>(path: string) => requestJson<T>(`${API}/${path}`, { headers: { authorization: `Bearer ${accessToken}` } });
    const channels = await get<Channels>("channels?part=snippet,statistics,contentDetails&mine=true");
    const uploads = channels.items?.[0]?.contentDetails.relatedPlaylists.uploads;
    let videos: Videos = {};
    if (uploads) {
      const list = await get<{ items?: { contentDetails: { videoId: string } }[] }>(`playlistItems?part=contentDetails&maxResults=20&playlistId=${uploads}`).catch(() => ({ items: [] })); // an empty channel answers 404
      const ids = (list.items ?? []).map((i) => i.contentDetails.videoId);
      if (ids.length) videos = await get<Videos>(`videos?part=statistics&id=${ids.join(",")}`);
    }
    return youtubeStats(channels, videos);
  },
};
