"use client";

import { useTranslations } from "next-intl";
import { useCloseDialog } from "@/components/ui/dialog";
import { ActionForm, SelectField, SubmitButton, TextField } from "@/components/ui/form";
import { saveSocialAccount } from "@/features/creators/actions";
import { PLATFORM_NAMES, PLATFORMS, type Platform } from "@/lib/constants";

type Values = { id: string; platform: Platform; handle: string; url: string; followers: number | null; avg_views: number | null; engagement_rate: number | null; synced: boolean };

export function SocialForm({ account }: { account?: Values }) {
  const t = useTranslations("creator.social");
  const o = useTranslations("options.labels");
  const close = useCloseDialog();
  return (
    <ActionForm action={saveSocialAccount} success={t("saved")} resetOnSuccess={!account} onSuccess={close} className="space-y-4">
      {account && <input type="hidden" name="id" value={account.id} />}
      {account?.synced && <p className="rounded-control bg-warn-soft px-4 py-3 text-sm text-warn">{t("editSynced")}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField name="platform" label={o("platform")} defaultValue={account?.platform} options={PLATFORMS.map((p) => ({ value: p, label: PLATFORM_NAMES[p] }))} />
        <TextField name="handle" label={t("handle")} placeholder="@" defaultValue={account?.handle} maxLength={100} autoCapitalize="none" required />
      </div>
      <TextField name="url" label={t("url")} hint={t("urlHint")} defaultValue={account?.url} placeholder="https://" optional />
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField name="followers" type="number" min={0} label={t("followers")} defaultValue={account?.followers ?? ""} />
        <TextField name="avg_views" type="number" min={0} label={t("views")} defaultValue={account?.avg_views ?? ""} optional />
        <TextField name="engagement_rate" type="number" min={0} max={100} step="0.01" label={t("engagement")} defaultValue={account?.engagement_rate ?? ""} optional />
      </div>
      <p className="text-sm text-slate">{t("selfReported")}</p>
      <SubmitButton>{t("save")}</SubmitButton>
    </ActionForm>
  );
}
