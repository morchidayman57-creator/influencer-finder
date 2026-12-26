import { getLocale, getTranslations } from "next-intl/server";
import { cardLink, RecentActivity, RecentMessages } from "@/components/dashboard/parts";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardTitle, Notice, PageHeader, Stat } from "@/components/ui/misc";
import { Link } from "@/i18n/navigation";
import { requireType } from "@/lib/auth";
import { PLATFORM_NAMES, type CollaborationStatus, type Platform } from "@/lib/constants";
import { money, plainNumber } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type Stats = { by_status: Partial<Record<CollaborationStatus, number>>; median_response_hours: number | null; agreed_budget: Record<string, number> | null; by_platform: Partial<Record<Platform, number>> | null };
const ORDER: CollaborationStatus[] = ["pending", "negotiation", "accepted", "completed", "rejected", "cancelled"];

export default async function BrandOverview() {
  const account = await requireType("brand");
  const [t, o, locale, db] = await Promise.all([getTranslations("brand.overview"), getTranslations("options.collaborationStatus"), getLocale(), createClient()]);
  const [favorites, campaigns, { data: raw }, { data: brand }] = await Promise.all([
    db.from("favorites").select("creator_id", { count: "exact", head: true }),
    db.from("campaigns").select("id", { count: "exact", head: true }).eq("brand_id", account.id).eq("status", "active"),
    db.rpc("brand_proposal_stats"),
    db.from("brand_profiles").select("company_name").eq("user_id", account.id).single(),
  ]);
  const stats = raw as unknown as Stats;
  const n = (s: CollaborationStatus) => stats.by_status[s] ?? 0;
  const sent = ORDER.reduce((sum, s) => sum + n(s), 0);
  const peak = Math.max(1, ...ORDER.map(n));
  const base = "/dashboard/brand";
  return (
    <>
      <PageHeader title={brand?.company_name ?? t("welcome", { name: account.profile.first_name })} description={t("subtitle")} actions={<ButtonLink href="/explore">{t("find")}</ButtonLink>} />
      {!brand?.company_name && <Notice className="mb-6 flex flex-wrap items-center justify-between gap-3">{t("needCompany")}<ButtonLink href={`${base}/profile`} size="sm">{t("completeCompany")}</ButtonLink></Notice>}
      <dl className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
        <Stat label={t("favorites")} value={favorites.count ?? 0} hint={account.limits.maxFavorites !== null ? t("ofLimit", { limit: account.limits.maxFavorites }) : undefined} href={<Link href={`${base}/favorites`} className="hover:underline">{t("open")}</Link>} />
        <Stat label={t("campaigns")} value={campaigns.count ?? 0} href={<Link href={`${base}/campaigns`} className="hover:underline">{t("open")}</Link>} />
        <Stat label={t("sent")} value={sent} href={<Link href={`${base}/collaborations`} className="hover:underline">{t("open")}</Link>} />
        <Stat label={t("pending")} value={n("pending") + n("negotiation")} href={<Link href={`${base}/collaborations?status=pending`} className="hover:underline">{t("open")}</Link>} />
        <Stat label={t("accepted")} value={n("accepted")} href={<Link href={`${base}/collaborations?status=accepted`} className="hover:underline">{t("open")}</Link>} />
      </dl>
      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardTitle>{t("outcomes")}</CardTitle>
            {sent ? (
              <dl className="space-y-3">
                {ORDER.map((s) => <div key={s} className="grid grid-cols-[8.5rem_1fr_2.5rem] items-center gap-3 text-sm"><dt>{o(s)}</dt><dd className="contents"><span className="h-3"><span className="block h-full rounded-r-[4px] bg-iris" style={{ width: `${(n(s) / peak) * 100}%` }} /></span><span className="text-right font-semibold tabular-nums">{n(s)}</span></dd></div>)}
              </dl>
            ) : <p className="text-sm text-slate">{t("noProposals")}</p>}
            <dl className="mt-6 grid gap-5 border-t border-line pt-5 sm:grid-cols-3">
              <Insight label={t("response")} locked={account.plan === "free" ? "Pro" : null}>{stats.median_response_hours != null ? (stats.median_response_hours < 1 ? t("underHour") : t("hours", { hours: plainNumber(locale, Math.round(stats.median_response_hours)) })) : "–"}</Insight>
              <Insight label={t("agreed")} locked={!account.limits.extendedSearch ? "Business" : null}>{Object.entries(stats.agreed_budget ?? {}).map(([c, v]) => money(locale, v, c)).join(" + ") || "–"}</Insight>
              <Insight label={t("platforms")} locked={!account.limits.extendedSearch ? "Business" : null}>{Object.entries(stats.by_platform ?? {}).map(([p, v]) => `${PLATFORM_NAMES[p as Platform]} ${v}`).join(", ") || "–"}</Insight>
            </dl>
          </Card>
          <RecentMessages base={`${base}/messages`} timeZone={account.profile.timezone} />
        </div>
        <RecentActivity timeZone={account.profile.timezone} />
      </div>
    </>
  );
}

async function Insight({ label, locked, children }: { label: string; locked: string | null; children: React.ReactNode }) {
  const t = await getTranslations("brand.overview");
  return <div><dt className="text-sm text-slate">{label}</dt><dd className="mt-0.5 font-semibold">{locked ? <Link href="/pricing" className={cardLink}>{t("withPlan", { plan: locked })}</Link> : children}</dd></div>;
}
