import { Megaphone, Plus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { ButtonLink } from "@/components/ui/button";
import { ActionForm, SubmitButton } from "@/components/ui/form";
import { Badge, Card, CardTitle, EmptyState, Notice, PageHeader, type Tone } from "@/components/ui/misc";
import { acceptInvitation, removeTeamMember } from "@/features/brand/actions";
import { Link } from "@/i18n/navigation";
import { requireType } from "@/lib/auth";
import type { CampaignStatus } from "@/lib/constants";
import { day, money } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

const TONE: Record<CampaignStatus, Tone> = { draft: "neutral", active: "good", paused: "warn", completed: "dark", archived: "neutral" };

export default async function CampaignsPage({ searchParams }: PageProps<"/[locale]/dashboard/brand/campaigns">) {
  const account = await requireType("brand");
  const archived = (await searchParams).archived === "1";
  const [t, o, locale, db] = await Promise.all([getTranslations("campaigns"), getTranslations("options.campaignStatus"), getLocale(), createClient()]);
  const list = db.from("campaigns").select("*, brand_profiles(company_name), campaign_creators(count), collaboration_requests(count)").order("created_at", { ascending: false }).limit(100);
  const [{ data }, { data: memberships }] = await Promise.all([
    archived ? list.eq("status", "archived") : list.neq("status", "archived"),
    db.from("brand_team_members").select("*").neq("brand_id", account.id),
  ]);
  const invitations = (memberships ?? []).filter((m) => m.status === "invited");
  const allowed = account.limits.campaigns;
  return (
    <>
      <PageHeader title={t("title")} description={t("subtitle")} actions={<>
        <ButtonLink href={archived ? "/dashboard/brand/campaigns" : "/dashboard/brand/campaigns?archived=1"} variant="ghost">{t(archived ? "showCurrent" : "showArchived")}</ButtonLink>
        {allowed && <ButtonLink href="/dashboard/brand/campaigns/new"><Plus className="size-4" aria-hidden />{t("create")}</ButtonLink>}</>} />
      {invitations.length > 0 && (
        <Card className="mb-6"><CardTitle>{t("invitations")}</CardTitle><ul className="space-y-3">
          {invitations.map((m) => <li key={m.id} className="flex flex-wrap items-center gap-3"><span className="min-w-0 flex-1">{t("invitation", { role: t(`roles.${m.role}`) })}</span>
            <ActionForm action={acceptInvitation} success={t("joined")}><input type="hidden" name="id" value={m.id} /><SubmitButton size="sm">{t("join")}</SubmitButton></ActionForm>
            <ActionForm action={removeTeamMember} success={t("declined")}><input type="hidden" name="id" value={m.id} /><SubmitButton size="sm" variant="secondary">{t("decline")}</SubmitButton></ActionForm></li>)}
        </ul></Card>
      )}
      {!allowed && <Notice className="mb-6 flex flex-wrap items-center justify-between gap-3">{t("locked")}<ButtonLink href="/pricing" size="sm">{t("upgrade")}</ButtonLink></Notice>}
      {data?.length ? (
        <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {data.map((c) => (
            <li key={c.id}><Card className="relative flex h-full flex-col transition-shadow hover:shadow-lift">
              <div className="flex items-start justify-between gap-3"><h2 className="min-w-0 text-lg font-semibold break-words"><Link href={`/dashboard/brand/campaigns/${c.id}`} className="after:absolute after:inset-0">{c.name}</Link></h2><Badge tone={TONE[c.status]}>{o(c.status)}</Badge></div>
              {c.brand_id !== account.id && <p className="mt-1 text-sm font-medium text-iris-dark">{t("sharedBy", { name: c.brand_profiles?.company_name ?? "" })}</p>}
              <p className="mt-2 line-clamp-2 text-sm text-slate">{c.description}</p>
              <dl className="mt-auto grid grid-cols-3 gap-3 pt-5 text-sm"><div><dt className="text-slate">{t("budget")}</dt><dd className="font-semibold">{c.budget != null ? money(locale, c.budget, c.currency) : "–"}</dd></div>
                <div><dt className="text-slate">{t("creators")}</dt><dd className="font-semibold">{c.campaign_creators[0]?.count ?? 0}</dd></div><div><dt className="text-slate">{t("ends")}</dt><dd className="font-semibold">{c.end_date ? day(locale, c.end_date) : "–"}</dd></div></dl>
            </Card></li>
          ))}
        </ul>
      ) : <EmptyState icon={Megaphone} title={t(archived ? "noArchived" : "empty.title")} action={allowed && !archived ? <ButtonLink href="/dashboard/brand/campaigns/new">{t("create")}</ButtonLink> : undefined}>{!archived && t("empty.body")}</EmptyState>}
    </>
  );
}
