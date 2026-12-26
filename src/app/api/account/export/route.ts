import { getAccount } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** Everything stored about the signed-in person, as JSON. Also available to suspended accounts. */
export async function GET() {
  const account = await getAccount();
  if (!account) return Response.json({ error: "Sign in to export your data" }, { status: 401 });
  const db = await createClient();
  const id = account.id;
  const either = `brand_id.eq.${id},creator_id.eq.${id}`;
  const queries = {
    creator_profile: db.from("creator_profiles").select("*, creator_categories(categories(slug)), social_accounts(*), portfolio_items(*)").eq("user_id", id),
    brand_profile: db.from("brand_profiles").select("*").eq("user_id", id),
    team_memberships: db.from("brand_team_members").select("*"),
    favorites: db.from("favorites").select("*"),
    conversations: db.from("conversations").select("*").or(either),
    messages: db.from("messages").select("*").order("created_at").limit(50_000),
    campaigns: db.from("campaigns").select("*, campaign_creators(*)").eq("brand_id", id),
    collaboration_requests: db.from("collaboration_requests").select("*, collaboration_events(*)").or(either),
    reviews: db.from("reviews").select("*").or(`reviewer_id.eq.${id},reviewee_id.eq.${id}`),
    notifications: db.from("notifications").select("*"),
  };
  const names = Object.keys(queries);
  const results = await Promise.all(Object.values(queries));
  const failedAt = results.findIndex((r) => r.error);
  if (failedAt >= 0) {
    console.error("export failed", names[failedAt], results[failedAt]?.error?.message);
    return Response.json({ error: "Export failed. Try again." }, { status: 500 });
  }
  const body = {
    exported_at: new Date().toISOString(),
    account: { email: account.email, ...account.profile },
    subscription: account.subscription,
    ...Object.fromEntries(names.map((n, i) => [n, results[i]?.data])),
  };
  return new Response(JSON.stringify(body, null, 2), {
    headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="influencer-finder-data.json"', "cache-control": "no-store" },
  });
}
