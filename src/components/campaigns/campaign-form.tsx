import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm, ChipGroup, SelectField, SubmitButton, TextArea, TextField } from "@/components/ui/form";
import { saveCampaign } from "@/features/campaigns/actions";
import { CAMPAIGN_STATUSES, COUNTRIES, CURRENCIES, PLATFORM_NAMES, PLATFORMS } from "@/lib/constants";
import { countryOptions, currencyOptions } from "@/lib/format";
import type { Database } from "@/types/database";

export async function CampaignForm({ campaign: c, currency }: { campaign?: Database["public"]["Tables"]["campaigns"]["Row"]; currency: string }) {
  const [t, o, locale] = await Promise.all([getTranslations("campaigns.form"), getTranslations("options"), getLocale()]);
  return (
    <ActionForm action={saveCampaign} success={c ? t("saved") : undefined} className="space-y-5">
      {c && <input type="hidden" name="id" value={c.id} />}
      <div className="grid gap-5 sm:grid-cols-[1fr_12rem]">
        <TextField name="name" label={t("name")} defaultValue={c?.name} maxLength={120} required />
        <SelectField name="status" label={t("status")} defaultValue={c?.status ?? "draft"} options={CAMPAIGN_STATUSES.filter((s) => c || s === "draft" || s === "active").map((s) => ({ value: s, label: o(`campaignStatus.${s}`) }))} />
      </div>
      <TextArea name="description" label={t("description")} defaultValue={c?.description ?? ""} rows={4} maxLength={3000} optional />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField name="budget" type="number" min={0} step="0.01" label={t("budget")} defaultValue={c?.budget ?? ""} optional />
        <SelectField name="currency" label={o("labels.currency")} defaultValue={c?.currency ?? currency} options={currencyOptions(locale, CURRENCIES)} />
        <TextField name="start_date" type="date" label={t("start")} defaultValue={c?.start_date ?? ""} optional />
        <TextField name="end_date" type="date" label={t("end")} defaultValue={c?.end_date ?? ""} optional />
      </div>
      <TextArea name="target_audience" label={t("audience")} hint={t("audienceHint")} defaultValue={c?.target_audience ?? ""} rows={2} maxLength={500} optional />
      <ChipGroup name="platforms[]" label={t("platforms")} defaultValue={c?.platforms} options={PLATFORMS.map((p) => ({ value: p, label: PLATFORM_NAMES[p] }))} />
      <ChipGroup name="target_countries[]" label={t("countries")} hint={t("countriesHint")} defaultValue={c?.target_countries} options={countryOptions(locale, COUNTRIES)} scroll />
      <SubmitButton>{t(c ? "save" : "create")}</SubmitButton>
    </ActionForm>
  );
}
