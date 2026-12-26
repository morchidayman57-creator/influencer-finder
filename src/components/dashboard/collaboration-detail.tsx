import { ExternalLink, Star } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ReportDialog } from "@/components/creator/report-dialog";
import { Avatar, Badge, Card, CardTitle, Notice, PageHeader } from "@/components/ui/misc";
import { PlatformIcon } from "@/components/ui/platform-icon";
import { Link } from "@/i18n/navigation";
import type { Account } from "@/lib/auth";
import { PLATFORM_NAMES } from "@/lib/constants";
import { countryName, dateTime, day, money } from "@/lib/format";
import { publicImage } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";
import { CollaborationActions } from "./collaboration-actions";
import { cardLink, StatusBadge } from "./parts";

type Terms = { budget: number; currency: string; deadline: string; deliverables: string };

export async function CollaborationDetail({ account, id }: { account: Account; id: string }) {
  if (!z.uuid().safeParse(id).success) notFound();
  const [t, o, locale, db] = await Promise.all([getTranslations("collaboration"), getTranslations("options"), getLocale(), createClient()]);
  const { data: r } = await db.from("collaboration_requests")
    .select("*, brand_profiles(*), creator_profiles(*), campaigns(id, name), collaboration_events(*), reviews(*)").eq("id", id).maybeSingle();
  if (!r) notFound();
  const role = account.profile.account_type;
  const party = account.id === r.brand_id || account.id === r.creator_id; // teammates may read, not act
  const brand = r.brand_profiles;
  const events = r.collaboration_events.sort((a, b) => a.created_at.localeCompare(b.created_at));
  const ownReview = r.reviews.find((v) => v.reviewer_id === account.id);
  const zone = account.profile.timezone;
  const facts = [
    [t("fields.platform"), <span key="p" className="flex items-center gap-2"><PlatformIcon platform={r.platform} />{PLATFORM_NAMES[r.platform]}</span>],
    [t("fields.format"), o(`formats.${r.content_format}`)],
    [t("fields.budget"), money(locale, r.budget, r.currency)],
    [t("fields.deadline"), day(locale, r.deadline)],
  ] as const;
  return (
    <>
      <PageHeader title={r.campaign_name} description={<span className="flex flex-wrap items-center gap-2"><StatusBadge status={r.status} />{t("sentOn", { date: day(locale, r.created_at) })}</span>} />
      <div className="grid items-start gap-6 xl:grid-cols-[1.7fr_1fr]">
        <div className="min-w-0 space-y-6">
          {party && r.status === "negotiation" && <Notice tone="brand">{t(role === "brand" ? "negotiationBrand" : "negotiationCreator")}</Notice>}
          <Card>
            <dl className="grid grid-cols-2 gap-5 lg:grid-cols-4">{facts.map(([label, value]) => <div key={label}><dt className="text-sm text-slate">{label}</dt><dd className="mt-0.5 font-semibold">{value}</dd></div>)}</dl>
            {([["description", r.description], ["deliverables", r.deliverables], ["additional", r.additional_info]] as const).map(([key, text]) => text && (
              <div key={key} className="mt-6"><h2 className="font-sans text-sm font-semibold tracking-normal">{t(`fields.${key}`)}</h2><p className="mt-1 max-w-[68ch] leading-relaxed whitespace-pre-line text-slate">{text}</p></div>
            ))}
            {party && <div className="mt-7 border-t border-line pt-5 empty:hidden"><CollaborationActions key={r.updated_at} request={r} role={role} canReview={r.status === "completed" && !ownReview} />
              {["rejected", "cancelled"].includes(r.status) && <p className="text-sm text-slate">{t("closed")}</p>}
              {ownReview && <p className="flex items-center gap-1.5 text-sm text-slate"><Star className="size-4 fill-[#f5a800] text-[#f5a800]" aria-hidden />{t("youRated", { rating: ownReview.rating })}</p>}</div>}
          </Card>
          <Card>
            <CardTitle>{t("history")}</CardTitle>
            <ol className="space-y-5 border-l-2 border-line pl-5">
              {events.map((e) => {
                const terms = e.terms as unknown as Terms;
                const who = e.actor_id === account.id ? t("you") : e.actor_id === r.brand_id ? brand?.company_name : r.creator_profiles?.display_name;
                const key = e.to_status === "pending" ? (e.from_status ? "revised" : "sent") : e.to_status;
                return (
                  <li key={e.id} className="relative before:absolute before:top-1.5 before:-left-[1.72rem] before:size-3 before:rounded-full before:border-2 before:border-white before:bg-iris">
                    <p><strong>{t(`events.${key}`, { name: who ?? t("unavailable") })}</strong> <span className="text-sm text-slate">{dateTime(locale, e.created_at, zone)}</span></p>
                    {(key === "sent" || key === "revised") && <p className="mt-0.5 text-sm text-slate">{t("eventTerms", { budget: money(locale, terms.budget, terms.currency), deadline: day(locale, terms.deadline) })}</p>}
                    {e.note && <p className="mt-2 rounded-control bg-mist px-4 py-3 text-sm whitespace-pre-line">{e.note}</p>}
                  </li>
                );
              })}
            </ol>
          </Card>
        </div>
        <Card>
          {role === "creator" ? (
            <>
              <CardTitle>{t("brand")}</CardTitle>
              {brand ? <>
                <div className="flex items-center gap-3"><Avatar src={publicImage("logos", brand.logo_path)} name={brand.company_name ?? "?"} className="rounded-control" /><div className="min-w-0"><strong className="block truncate">{brand.company_name}</strong><span className="text-sm text-slate">{countryName(locale, brand.country)}</span></div></div>
                {brand.description && <p className="mt-4 text-sm leading-relaxed text-slate">{brand.description}</p>}
                <ul className="mt-4 space-y-2 text-sm">
                  {brand.industry && <li><Badge>{o(`industries.${brand.industry}`)}</Badge></li>}
                  {brand.website && <li><a href={brand.website} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1.5 font-semibold break-all text-iris-dark hover:underline">{new URL(brand.website).hostname}<ExternalLink className="size-3.5 shrink-0" aria-hidden /></a></li>}
                  {brand.contact_email && <li className="break-all">{brand.contact_email}</li>}{brand.contact_phone && <li>{brand.contact_phone}</li>}
                </ul>
                <ReportDialog type="brand_profile" target={r.brand_id} triggerProps={{ className: "mt-5 w-full" }} />
              </> : <p className="text-sm text-slate">{t("unavailable")}</p>}
            </>
          ) : (
            <>
              <CardTitle>{t("creator")}</CardTitle>
              {r.creator_profiles ? <div className="flex items-center gap-3"><Avatar src={publicImage("avatars", r.creator_profiles.avatar_path)} name={r.creator_profiles.display_name ?? "?"} /><div className="min-w-0"><strong className="block truncate">{r.creator_profiles.display_name}</strong><Link href={`/creators/${r.creator_profiles.username}`} className={cardLink}>{t("viewProfile")}</Link></div></div> : <p className="text-sm text-slate">{t("unavailable")}</p>}
              {r.campaigns && <p className="mt-5 border-t border-line pt-4 text-sm text-slate">{t("partOf")} <Link href={`/dashboard/brand/campaigns/${r.campaigns.id}`} className={cardLink}>{r.campaigns.name}</Link></p>}
            </>
          )}
        </Card>
      </div>
    </>
  );
}
