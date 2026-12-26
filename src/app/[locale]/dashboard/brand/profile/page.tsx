import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm, ChipGroup, SelectField, SubmitButton, TextArea, TextField } from "@/components/ui/form";
import { ImageUpload } from "@/components/ui/image-upload";
import { Avatar, Card, CardTitle, PageHeader } from "@/components/ui/misc";
import { TeamCard } from "@/components/brand/team-card";
import { updateBrandProfile, updateLogo } from "@/features/brand/actions";
import { requireType } from "@/lib/auth";
import { COMPANY_SIZES, COUNTRIES, INDUSTRIES, PLATFORM_NAMES, PLATFORMS } from "@/lib/constants";
import { countryOptions } from "@/lib/format";
import { publicImage } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";

export default async function BrandProfilePage() {
  const account = await requireType("brand");
  const [t, o, locale, db] = await Promise.all([getTranslations("brand.profile"), getTranslations("options"), getLocale(), createClient()]);
  const { data: b, error } = await db.from("brand_profiles").select("*").eq("user_id", account.id).single();
  if (error) throw new Error(`brand profile: ${error.message}`);
  return (
    <>
      <PageHeader title={t("title")} description={t("subtitle")} />
      <div className="max-w-3xl space-y-6">
        <Card>
          <CardTitle>{t("logo")}</CardTitle>
          <div className="flex flex-wrap items-center gap-5"><Avatar src={publicImage("logos", b.logo_path)} name={b.company_name ?? account.profile.first_name} className="size-24 rounded-card text-2xl" /><ImageUpload action={updateLogo} label={t("logoUpload")} success={t("logoSaved")} /></div>
        </Card>
        <Card>
          <CardTitle>{t("details")}</CardTitle>
          <ActionForm action={updateBrandProfile} success={t("saved")} className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField name="company_name" label={t("name")} defaultValue={b.company_name ?? ""} maxLength={120} autoComplete="organization" required />
              <TextField name="website" label={t("website")} defaultValue={b.website ?? ""} placeholder="https://" autoComplete="url" optional />
              <SelectField name="country" label={o("labels.country")} defaultValue={b.country ?? account.profile.country} options={countryOptions(locale, COUNTRIES)} />
              <SelectField name="industry" label={t("industry")} defaultValue={b.industry ?? ""} placeholder={t("choose")} options={INDUSTRIES.map((i) => ({ value: i, label: o(`industries.${i}`) }))} optional />
              <SelectField name="company_size" label={t("size")} defaultValue={b.company_size ?? ""} placeholder={t("choose")} options={COMPANY_SIZES.map((s) => ({ value: s, label: t("people", { size: s.replace("-", "–") }) }))} optional />
            </div>
            <TextArea name="description" label={t("description")} hint={t("descriptionHint")} defaultValue={b.description ?? ""} rows={5} maxLength={1500} optional />
            <ChipGroup name="preferred_platforms[]" label={t("platforms")} defaultValue={b.preferred_platforms} options={PLATFORMS.map((p) => ({ value: p, label: PLATFORM_NAMES[p] }))} />
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField name="contact_email" type="email" label={t("contactEmail")} defaultValue={b.contact_email ?? ""} optional />
              <TextField name="contact_phone" type="tel" label={t("contactPhone")} defaultValue={b.contact_phone ?? ""} optional />
            </div>
            <p className="-mt-2 text-sm text-slate">{t("contactHint")}</p>
            <SubmitButton>{t("save")}</SubmitButton>
          </ActionForm>
        </Card>
        <TeamCard account={account} />
      </div>
    </>
  );
}
