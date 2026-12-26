import { AtSign, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { SocialForm } from "@/components/creator/social-form";
import { VerificationBadge } from "@/components/creator/verification-badge";
import { buttonClass } from "@/components/ui/button";
import { ConfirmAction, Dialog } from "@/components/ui/dialog";
import { ActionForm, SubmitButton } from "@/components/ui/form";
import { Card, CardTitle, EmptyState, Notice, PageHeader } from "@/components/ui/misc";
import { PlatformIcon } from "@/components/ui/platform-icon";
import { removeSocialAccount, syncSocialAccount } from "@/features/creators/actions";
import { getOwnCreator } from "@/features/creators/own";
import { requireType } from "@/lib/auth";
import { PLATFORM_NAMES, PLATFORMS } from "@/lib/constants";
import { compactNumber, dateTime, percent } from "@/lib/format";
import { getProvider } from "@/lib/social";

export default async function SocialAccountsPage({ searchParams }: PageProps<"/[locale]/dashboard/creator/social-accounts">) {
  const account = await requireType("creator");
  const { error, connected } = await searchParams;
  const [t, e, locale, creator] = await Promise.all([getTranslations("creator.social"), getTranslations("errors"), getLocale(), getOwnCreator(account.id)]);
  const add = <Dialog trigger={<><Plus className="size-4" aria-hidden />{t("add")}</>} title={t("add")}><SocialForm /></Dialog>;
  return (
    <>
      <PageHeader title={t("title")} description={t("subtitle")} actions={creator.social_accounts.length > 0 && add} />
      {typeof error === "string" && <Notice tone="bad" className="mb-6">{e.has(error) ? e(error) : e("unexpected")}</Notice>}
      {connected === "1" && <Notice tone="good" className="mb-6">{t("connected")}</Notice>}
      <div className="grid items-start gap-6 xl:grid-cols-[1.7fr_1fr]">
        {creator.social_accounts.length ? (
          <ul className="space-y-4">
            {creator.social_accounts.map((s) => {
              const linked = s.verification_status === "connected" || s.verification_status === "verified";
              return (
                <li key={s.id}><Card>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <PlatformIcon platform={s.platform} className="size-6" /><h2 className="min-w-0 truncate text-lg font-semibold">@{s.handle}</h2><VerificationBadge status={s.verification_status} />
                    <div className="ml-auto flex items-center gap-1">
                      {linked && <ActionForm action={syncSocialAccount} success={t("syncedToast")}><input type="hidden" name="id" value={s.id} /><SubmitButton variant="ghost" size="sm"><RefreshCw className="size-4" aria-hidden />{t("sync")}</SubmitButton></ActionForm>}
                      <Dialog trigger={<Pencil className="size-4" aria-hidden />} title={t("edit")} triggerProps={{ variant: "ghost", size: "icon", "aria-label": t("editName", { name: s.handle }) }}><SocialForm account={{ ...s, synced: linked }} /></Dialog>
                      <ConfirmAction action={removeSocialAccount} fields={{ id: s.id }} title={t("removeTitle", { name: s.handle })} description={t("removeBody")} confirm={t("remove")} success={t("removed")} triggerProps={{ size: "icon", "aria-label": t("removeTitle", { name: s.handle }) }} trigger={<Trash2 className="size-4" aria-hidden />} />
                    </div>
                  </div>
                  <dl className="mt-4 grid grid-cols-3 gap-4">
                    {([["followers", compactNumber(locale, s.followers)], ["views", compactNumber(locale, s.avg_views)], ["engagement", percent(locale, s.engagement_rate)]] as const).map(([k, v]) => <div key={k}><dt className="text-sm text-slate">{t(k)}</dt><dd className="font-display text-2xl font-semibold tabular-nums">{v}</dd></div>)}
                  </dl>
                  <p className="mt-3 text-sm text-slate">{s.last_synced_at ? t("lastSync", { date: dateTime(locale, s.last_synced_at, account.profile.timezone) }) : t("neverSynced")}</p>
                </Card></li>
              );
            })}
          </ul>
        ) : <EmptyState icon={AtSign} title={t("empty.title")} action={add}>{t("empty.body")}</EmptyState>}
        <Card>
          <CardTitle>{t("connect.title")}</CardTitle>
          <p className="text-sm leading-relaxed text-slate">{t("connect.body")}</p>
          <ul className="mt-5 space-y-3">
            {PLATFORMS.map((p) => (
              <li key={p} className="flex items-center gap-3"><PlatformIcon platform={p} className="size-5" /><span className="flex-1 font-medium">{PLATFORM_NAMES[p]}</span>
                {getProvider(p) ? <a href={`/api/social/${p}/connect`} className={buttonClass({ variant: "secondary", size: "sm" })}>{t("connect.button")}</a> : <span className="text-sm text-slate">{t("connect.unavailable")}</span>}</li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
