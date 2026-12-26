import { Handshake } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { ButtonLink } from "@/components/ui/button";
import { Card, EmptyState, PageHeader } from "@/components/ui/misc";
import { Pagination } from "@/components/ui/pagination";
import { PlatformIcon } from "@/components/ui/platform-icon";
import { Link } from "@/i18n/navigation";
import type { Account } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { PLATFORM_NAMES, type CollaborationStatus } from "@/lib/constants";
import { day, money } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { StatusBadge } from "./parts";

const STATUSES: CollaborationStatus[] = ["pending", "negotiation", "accepted", "completed", "rejected", "cancelled"];
const SIZE = 20;

export async function CollaborationList({ account, status, page }: { account: Account; status: unknown; page: unknown }) {
  const type = account.profile.account_type;
  const base = `/dashboard/${type}/collaborations`;
  const current = STATUSES.find((s) => s === status);
  const at = Math.max(1, Math.floor(Number(page)) || 1);
  const [t, o, locale, db] = await Promise.all([getTranslations("collaboration"), getTranslations("options.collaborationStatus"), getLocale(), createClient()]);
  let query = db.from("collaboration_requests").select("*, brand_profiles(company_name), creator_profiles(display_name)", { count: "exact" })
    .eq(type === "brand" ? "brand_id" : "creator_id", account.id).order("updated_at", { ascending: false }).range((at - 1) * SIZE, at * SIZE - 1);
  if (current) query = query.eq("status", current);
  const { data, count } = await query;
  const tab = "rounded-full px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap transition-colors";
  return (
    <>
      <PageHeader title={t("list.title")} description={t(`list.${type}`)} actions={type === "brand" && <ButtonLink href="/explore">{t("list.find")}</ButtonLink>} />
      <nav aria-label={t("list.filter")} className="mb-5 flex gap-1.5 overflow-x-auto pb-1">
        <Link href={base} aria-current={!current ? "page" : undefined} className={cn(tab, !current ? "bg-navy text-white" : "text-slate hover:bg-lilac")}>{t("list.all")}</Link>
        {STATUSES.map((s) => <Link key={s} href={`${base}?status=${s}`} aria-current={current === s ? "page" : undefined} className={cn(tab, current === s ? "bg-navy text-white" : "text-slate hover:bg-lilac")}>{o(s)}</Link>)}
      </nav>
      {data?.length ? (
        <Card className="p-0 sm:p-0"><ul className="divide-y divide-line">
          {data.map((r) => (
            <li key={r.id} className="relative grid items-center gap-x-4 gap-y-1 px-5 py-4 hover:bg-mist sm:grid-cols-[1fr_auto_8.5rem]">
              <div className="min-w-0"><Link href={`${base}/${r.id}`} className="font-semibold after:absolute after:inset-0">{r.campaign_name}</Link>
                <p className="flex items-center gap-1.5 truncate text-sm text-slate"><PlatformIcon platform={r.platform} className="size-3.5 shrink-0" /><span className="sr-only">{PLATFORM_NAMES[r.platform]}</span>{type === "brand" ? (r.creator_profiles?.display_name ?? t("unavailable")) : (r.brand_profiles?.company_name ?? t("unavailable"))}, {t("due", { date: day(locale, r.deadline) })}</p></div>
              <span className="font-semibold tabular-nums">{money(locale, r.budget, r.currency)}</span>
              <span className="sm:text-right"><StatusBadge status={r.status} /></span>
            </li>
          ))}
        </ul></Card>
      ) : <EmptyState icon={Handshake} title={t(current ? "list.noneFiltered" : "list.none")} action={type === "brand" ? <ButtonLink href="/explore">{t("list.find")}</ButtonLink> : <ButtonLink href="/dashboard/creator/profile" variant="secondary">{t("list.improve")}</ButtonLink>}>{t(`list.${type}Empty`)}</EmptyState>}
      <Pagination page={at} pages={Math.ceil((count ?? 0) / SIZE)} pathname={base} query={current ? { status: current } : {}} />
    </>
  );
}
