import { Check, Circle, Eye } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { VerificationBadge } from "@/components/creator/verification-badge";
import { LineChart } from "@/components/dashboard/line-chart";
import { cardLink, RecentActivity, RecentMessages } from "@/components/dashboard/parts";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardTitle, PageHeader, Stat } from "@/components/ui/misc";
import { PlatformIcon } from "@/components/ui/platform-icon";
import { COMPLETION_KEYS, profileCompletion } from "@/features/creators/completion";
import { getOwnCreator } from "@/features/creators/own";
import { Link } from "@/i18n/navigation";
import { requireType } from "@/lib/auth";
import { compactNumber, day } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type Views = { last_30_days: number; days: number; series: { date: string; views: number }[] | null };

export default async function CreatorOverview() {
  const account = await requireType("creator");
  const [t, locale, db, creator] = await Promise.all([getTranslations("creator.overview"), getLocale(), createClient(), getOwnCreator(account.id)]);
  const count = (status: "pending" | "accepted") => db.from("collaboration_requests").select("id", { count: "exact", head: true }).eq("creator_id", account.id).eq("status", status);
  const [{ data: stats }, pending, accepted, { data: unread }] = await Promise.all([db.rpc("creator_view_stats"), count("pending"), count("accepted"), db.rpc("unread_message_count")]);
  const views = stats as unknown as Views;
  const completion = profileCompletion(creator);
  const short = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <>
      <PageHeader title={t("title", { name: account.profile.first_name })} description={creator.is_visible ? t("live") : t("notLive")}
        actions={creator.is_visible ? <ButtonLink href={`/creators/${creator.username}`} variant="secondary"><Eye className="size-4" aria-hidden />{t("viewProfile")}</ButtonLink> : <ButtonLink href="/dashboard/creator/profile">{t("finish")}</ButtonLink>} />
      <dl className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label={t("views30")} value={views.last_30_days} />
        <Stat label={t("unread")} value={unread ?? 0} href={<Link href="/dashboard/creator/messages" className="hover:underline">{t("openMessages")}</Link>} />
        <Stat label={t("pending")} value={pending.count ?? 0} href={<Link href="/dashboard/creator/collaborations?status=pending" className="hover:underline">{t("review")}</Link>} />
        <Stat label={t("accepted")} value={accepted.count ?? 0} href={<Link href="/dashboard/creator/collaborations?status=accepted" className="hover:underline">{t("review")}</Link>} />
      </dl>
      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardTitle>{views.days ? t("viewsChart", { days: views.days }) : t("viewsTitle")}</CardTitle>
            {views.series ? <LineChart name={t("viewsSeries")} points={views.series.map((p) => ({ label: short.format(new Date(p.date)), value: p.views }))} />
              : <p className="rounded-control bg-lilac px-4 py-5 text-sm">{t.rich("viewsLocked", { link: (c) => <Link href="/pricing" className="font-semibold text-iris-dark underline">{c}</Link> })}</p>}
          </Card>
          <RecentMessages base="/dashboard/creator/messages" timeZone={account.profile.timezone} />
        </div>
        <div className="min-w-0 space-y-6">
          <Card>
            <CardTitle aside={<span className="font-display text-xl font-semibold tabular-nums">{completion.percent}%</span>}>{t("completion")}</CardTitle>
            <div role="progressbar" aria-valuenow={completion.percent} aria-valuemin={0} aria-valuemax={100} aria-label={t("completion")} className="h-2 overflow-hidden rounded-full bg-lilac"><div className="h-full rounded-full bg-iris" style={{ width: `${completion.percent}%` }} /></div>
            <ul className="mt-4 space-y-2 text-sm">
              {COMPLETION_KEYS.map((k) => {
                const missing = completion.missing.includes(k);
                return <li key={k} className="flex items-center gap-2.5">{missing ? <Circle className="size-4 text-field" aria-hidden /> : <Check className="size-4 text-good" aria-hidden />}
                  {missing ? <Link href={k === "social" ? "/dashboard/creator/social-accounts" : "/dashboard/creator/profile"} className="font-medium hover:underline">{t(`steps.${k}`)}</Link> : <span className="text-slate">{t(`steps.${k}`)}</span>}</li>;
              })}
            </ul>
          </Card>
          <Card>
            <CardTitle aside={<Link href="/dashboard/creator/social-accounts" className={cardLink}>{t("manage")}</Link>}>{t("accounts")}</CardTitle>
            {creator.social_accounts.length ? <ul className="space-y-3">
              {creator.social_accounts.map((s) => <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1"><PlatformIcon platform={s.platform} className="size-5" /><span className="min-w-0 flex-1 truncate font-medium">@{s.handle}</span><span className="font-semibold tabular-nums">{compactNumber(locale, s.followers)}</span><VerificationBadge status={s.verification_status} />{s.last_synced_at && <span className="w-full text-xs text-slate">{t("synced", { date: day(locale, s.last_synced_at) })}</span>}</li>)}
            </ul> : <p className="text-sm text-slate">{t("noAccounts")}</p>}
          </Card>
          <RecentActivity timeZone={account.profile.timezone} />
        </div>
      </div>
    </>
  );
}
