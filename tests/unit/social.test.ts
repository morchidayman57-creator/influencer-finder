import { afterEach, describe, expect, it, vi } from "vitest";
import { getProvider } from "@/lib/social";
import { instagramStats } from "@/lib/social/instagram";
import { tiktokStats } from "@/lib/social/tiktok";
import { youtubeStats } from "@/lib/social/youtube";

afterEach(() => vi.unstubAllEnvs());

describe("statistics read from official API answers", () => {
  it("YouTube", () => {
    const channel = { id: "UC1", snippet: { title: "Ana", customUrl: "@ana" }, statistics: { subscriberCount: "1200" }, contentDetails: { relatedPlaylists: {} } };
    const videos = { items: [{ statistics: { viewCount: "100", likeCount: "8", commentCount: "2" } }, { statistics: { viewCount: "300", likeCount: "10" } }] };
    expect(youtubeStats({ items: [channel] }, videos)).toEqual({ externalId: "UC1", handle: "ana", url: "https://www.youtube.com/@ana", followers: 1200, avgViews: 200, engagementRate: 5 });
    expect(youtubeStats({ items: [{ ...channel, statistics: { subscriberCount: "1000", hiddenSubscriberCount: true } }] }, {})).toMatchObject({ followers: null, avgViews: null, engagementRate: null });
    expect(() => youtubeStats({}, {})).toThrow();
  });
  it("TikTok", () => {
    expect(tiktokStats({ data: { user: { open_id: "o1", username: "ana", follower_count: 500 } } }, { data: { videos: [{ view_count: 1000, like_count: 50, comment_count: 5, share_count: 5 }] } }))
      .toEqual({ externalId: "o1", handle: "ana", url: "https://www.tiktok.com/@ana", followers: 500, avgViews: 1000, engagementRate: 6 });
    expect(tiktokStats({ data: { user: { open_id: "o1", display_name: "Ana" } } }, {})).toMatchObject({ followers: null, avgViews: null });
  });
  it("Instagram never invents average views", () => {
    expect(instagramStats({ user_id: 9, username: "ana", followers_count: 1000 }, { data: [{ like_count: 40, comments_count: 10 }] })).toMatchObject({ externalId: "9", followers: 1000, avgViews: null, engagementRate: 5 });
    expect(() => instagramStats({}, {})).toThrow();
  });
});

describe("providers", () => {
  it("are unavailable without credentials", () => {
    for (const key of ["GOOGLE_CLIENT_ID", "TIKTOK_CLIENT_KEY", "INSTAGRAM_APP_ID"]) vi.stubEnv(key, "");
    for (const p of ["youtube", "tiktok", "instagram"] as const) expect(getProvider(p)?.isConfigured() ?? false).toBe(false);
  });
  it("never put the secret in the address the browser visits", () => {
    vi.stubEnv("SUPABASE_SECRET_KEY", "test"); vi.stubEnv("GOOGLE_CLIENT_ID", "public-id"); vi.stubEnv("GOOGLE_CLIENT_SECRET", "top-secret"); vi.stubEnv("TOKEN_ENCRYPTION_KEY", Buffer.alloc(32, 1).toString("base64"));
    const url = getProvider("youtube")!.authorizeUrl({ state: "s", redirectUri: "https://x.test/cb", codeChallenge: "c" });
    expect(url).toContain("public-id"); expect(url).toContain("state=s"); expect(url).not.toContain("top-secret");
  });
});
