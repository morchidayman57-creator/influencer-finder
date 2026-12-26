import { Send, X } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { CampaignForm } from "@/components/campaigns/campaign-form";
import { cardLink, StatusBadge } from "@/components/dashboard/parts";
import { ButtonLink } from "@/components/ui/button";
import { ConfirmAction, Dialog } from "@/components/ui/dialog";
import { ActionForm, SelectField, SubmitButton } from "@/components/ui/form";
import { Avatar, Badge, Card, CardTitle, PageHeader } from "@/components/ui/misc";
import { addCampaignCreator, archiveCampaign, removeCampaignCreator } from "@/features/campaigns/actions";
import { Link } from "@/i18n/navigation";
import { requireType } from "@/lib/auth";
import { PLATFORM_NAMES } from "@/lib/constants";
import { countryName, day, money } from "@/lib/format";
import { publicImage } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";

export default async function CampaignPage({ params }: PageProps<"/[locale]/dashboard/brand/campaigns/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const account = await requireType("brand");
  const [t, o, locale, db] = await Promise.all([getTranslations("campaigns"), getTranslations("options.campaignStatus"), getLocale(), createClient()]);
  const [{ data: c }, { data: favorites }, { data: membership }] = await Promise.all([
    db.from("campaigns").select("*, campaign_creators(creator_id, creator_profiles(user_id, display_name, username, avatar_path, is_visible)), collaboration_requests(id, campaign_name, status, budget, currency, creator_profiles(display_name))").eq("id", id).maybeSingle(),
    db.from("favorites").select("creator_profiles(user_id, display_name)"),
    db.from("brand_team_members").select("role, brand_id").eq("member_id", account.id).eq("status", "active"),
  ]);
  if (!c) notFound();
  const owner = c.brand_id === account.id;
  const canEdit = owner ? account.limits.campaigns : Boolean(membership?.some((m) => m.brand_id === c.brand_id && m.role === "editor"));
  const inCampaign = new Set(c.campaign_creators.map((x) => x.creator_id));
  const candidates = (favorites ?? []).flatMap((f) => f.creator_profiles && !inCampaign.has(f.creator_profiles.user_id) ? [{ value: f.creator_profiles.user_id, label: f.creator_profiles.display_name ?? "" }] : []);
  const agreed = c.collaboration_requests.filter((r) => ["accepted", "completed"].includes(r.status) && r.currency === c.currency).reduce((s, r) => s + r.budget, 0);
  return (
    <>
      <PageHeader title={c.name} description={<Badge>{o(c.status)}</Badge>} actions={<>
        {canEdit && <Dialog wide trigger={t("edit")} title={t("edit")} triggerProps={{ variant: "secondary" }}><CampaignForm key={c.updated_at} campaign={c} currency={c.currency} /></Dialog>}
        {owner && c.status !== "archived" && <ConfirmAction action={archiveCampaign} fields={{ id: c.id }} trigger={t("archive")} title={t("archiveTitle")} description={t("archiveBody")} confirm={t("archive")} success={t("archived")} triggerProps={{ size: "md" }} />}</>} />
      <div className="grid items-start gap-6 xl:grid-cols-[1.7fr_1fr]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardTitle>{t("selected")}</CardTitle>
            {c.campaign_creators.length ? <ul className="divide-y divide-line">
              {c.campaign_creators.map(({ creator_id, creator_profiles: p }) => <li key={creator_id} className="flex items-center gap-3 py-3">
                <Avatar src={publicImage("avatars", p?.avatar_path)} name={p?.display_name ?? "?"} /><span className="min-w-0 flex-1 truncate font-medium">{p ? <Link href={`/creators/${p.username}`} className="hover:underline">{p.display_name}</Link> : t("unavailable")}</span>
                {owner && p && c.status !== "archived" && <ButtonLink size="sm" variant="secondary" href={{ pathname: "/dashboard/brand/collaborations/new", query: { creator: p.username!, campaign: c.id } }}><Send className="size-4" aria-hidden />{t("propose")}</ButtonLink>}
                {canEdit && <ActionForm action={removeCampaignCreator} success={t("creatorRemoved")}><input type="hidden" name="campaign" value={c.id} /><input type="hidden" name="creator" value={creator_id} /><SubmitButton variant="ghost" size="icon" aria-label={t("removeCreator", { name: p?.display_name ?? "" })}><X className="size-4" aria-hidden /></SubmitButton></ActionForm>}
              </li>)}
            </ul> : <p className="text-sm text-slate">{t("noCreators")}</p>}
            {canEdit && c.status !== "archived" && (candidates.length ? (
              <ActionForm key={candidates.length} action={addCampaignCreator} success={t("creatorAdded")} className="mt-5 flex flex-wrap items-end gap-3 border-t border-line pt-5">
                <input type="hidden" name="campaign" value={c.id} /><SelectField name="creator" label={t("addFromFavorites")} options={candidates} className="flex-1 basis-56" /><SubmitButton variant="secondary">{t("add")}</SubmitButton>
              </ActionForm>
            ) : <p className="mt-4 border-t border-line pt-4 text-sm text-slate">{t.rich("saveFirst", { link: (x) => <Link href="/explore" className={cardLink}>{x}</Link> })}</p>)}
          </Card>
          <Card>
            <CardTitle>{t("proposals")}</CardTitle>
            {c.collaboration_requests.length ? <ul className="divide-y divide-line">
              {c.collaboration_requests.map((r) => <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3"><Link href={`/dashboard/brand/collaborations/${r.id}`} className="min-w-0 flex-1 basis-40 truncate font-medium hover:underline">{r.creator_profiles?.display_name ?? t("unavailable")}</Link><span className="font-semibold tabular-nums">{money(locale, r.budget, r.currency)}</span><StatusBadge status={r.status} /></li>)}
            </ul> : <p className="text-sm text-slate">{t("noProposals")}</p>}
          </Card>
        </div>
        <Card>
          <CardTitle>{t("brief")}</CardTitle>
          {c.description && <p className="mb-5 text-sm leading-relaxed whitespace-pre-line text-slate">{c.description}</p>}
          <dl className="space-y-3 text-sm">
            {([
              [t("budget"), c.budget != null ? money(locale, c.budget, c.currency) : null], [t("agreed"), agreed ? money(locale, agreed, c.currency) : null],
              [t("dates"), c.start_date || c.end_date ? `${c.start_date ? day(locale, c.start_date) : "…"} – ${c.end_date ? day(locale, c.end_date) : "…"}` : null],
              [t("form.audience"), c.target_audience], [t("form.platforms"), c.platforms.map((p) => PLATFORM_NAMES[p]).join(", ")], [t("form.countries"), c.target_countries.map((x) => countryName(locale, x)).join(", ")],
            ] as const).map(([k, v]) => v && <div key={k}><dt className="text-slate">{k}</dt><dd className="font-medium">{v}</dd></div>)}
          </dl>
        </Card>
      </div>
    </>
  );
}
