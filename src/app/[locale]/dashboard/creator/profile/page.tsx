import { Plus, Trash2 } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Image from "next/image";
import { ButtonLink } from "@/components/ui/button";
import { ConfirmAction, Dialog } from "@/components/ui/dialog";
import { ActionForm, ChipGroup, SelectField, SubmitButton, TextArea, TextField } from "@/components/ui/form";
import { ImageUpload } from "@/components/ui/image-upload";
import { Avatar, Card, CardTitle, Notice, PageHeader } from "@/components/ui/misc";
import { PortfolioForm } from "@/components/creator/portfolio-form";
import { profileCompletion, REQUIRED_KEYS } from "@/features/creators/completion";
import { removePortfolioItem, setPublished, updateAvatar, updateCreatorProfile } from "@/features/creators/actions";
import { getOwnCreator } from "@/features/creators/own";
import { requireType } from "@/lib/auth";
import { CATEGORIES, CONTACT_PREFERENCES, COUNTRIES, CURRENCIES, LANGUAGES } from "@/lib/constants";
import { countryOptions, currencyOptions, languageOptions } from "@/lib/format";
import { publicImage } from "@/lib/storage";

export default async function CreatorProfilePage() {
  const account = await requireType("creator");
  const [t, o, s, locale, p] = await Promise.all([getTranslations("creator.profile"), getTranslations("options"), getTranslations("creator.overview.steps"), getLocale(), getOwnCreator(account.id)]);
  const { canPublish, missing } = profileCompletion(p);
  return (
    <>
      <PageHeader title={t("title")} description={t("subtitle")} actions={p.username && p.is_visible && <ButtonLink href={`/creators/${p.username}`} variant="secondary">{t("view")}</ButtonLink>} />
      <div className="max-w-3xl space-y-6">
        {p.moderation_status === "hidden" ? <Notice tone="bad">{t("hidden")}</Notice> : (
          <Card className={p.is_published ? "" : "border-iris/40 bg-lilac"}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 flex-1 basis-72">
                <h2 className="text-lg font-semibold">{t(p.is_published ? "published" : "unpublished")}</h2>
                <p className="mt-1 text-sm text-slate">{p.is_published ? t("publishedBody") : canPublish ? t("readyBody") : t("missingBody", { items: missing.filter((k) => REQUIRED_KEYS.includes(k)).map((k) => s(k)).join(", ") })}</p>
              </div>
              <ActionForm action={setPublished} success={t(p.is_published ? "unpublishedToast" : "publishedToast")}>
                <input type="hidden" name="published" value={String(!p.is_published)} />
                <SubmitButton variant={p.is_published ? "secondary" : "primary"} disabled={!p.is_published && !canPublish}>{t(p.is_published ? "unpublish" : "publish")}</SubmitButton>
              </ActionForm>
            </div>
          </Card>
        )}
        <Card>
          <CardTitle>{t("photo")}</CardTitle>
          <div className="flex flex-wrap items-center gap-5"><Avatar src={publicImage("avatars", p.avatar_path)} name={p.display_name ?? account.profile.first_name} className="size-24 text-2xl" /><ImageUpload action={updateAvatar} label={t("photoUpload")} success={t("photoSaved")} /></div>
        </Card>
        <Card>
          <CardTitle>{t("public")}</CardTitle>
          <ActionForm action={updateCreatorProfile} success={t("saved")} className="space-y-6">
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField name="display_name" label={t("displayName")} defaultValue={p.display_name ?? ""} maxLength={80} required />
              <TextField name="username" label={t("username")} hint={t("usernameHint")} defaultValue={p.username ?? ""} maxLength={30} autoCapitalize="none" spellCheck={false} required />
            </div>
            <TextArea name="bio" label={t("bio")} hint={t("bioHint")} defaultValue={p.bio ?? ""} rows={5} maxLength={1000} required />
            <SelectField name="country" label={o("labels.country")} defaultValue={p.country ?? account.profile.country} options={countryOptions(locale, COUNTRIES)} />
            <ChipGroup name="categories[]" label={t("categories")} hint={t("categoriesHint")} defaultValue={p.categories} options={CATEGORIES.map((c) => ({ value: c, label: o(`categories.${c}`) }))} />
            <ChipGroup name="languages[]" label={t("languages")} defaultValue={p.languages} options={languageOptions(locale, LANGUAGES)} scroll />
            <div className="grid gap-5 sm:grid-cols-3">
              <TextField name="price_min" type="number" min={0} step="1" label={t("priceMin")} defaultValue={p.price_min ?? ""} optional />
              <TextField name="price_max" type="number" min={0} step="1" label={t("priceMax")} defaultValue={p.price_max ?? ""} optional />
              <SelectField name="currency" label={o("labels.currency")} defaultValue={p.currency} options={currencyOptions(locale, CURRENCIES)} />
            </div>
            <p className="-mt-3 text-sm text-slate">{t("priceHint")}</p>
            <SelectField name="contact_preference" label={t("contact")} defaultValue={p.contact_preference} options={CONTACT_PREFERENCES.map((c) => ({ value: c, label: o(`contact.${c}`) }))} />
            <SubmitButton>{t("save")}</SubmitButton>
          </ActionForm>
        </Card>
        <Card>
          <CardTitle aside={<Dialog trigger={<><Plus className="size-4" aria-hidden />{t("portfolioAdd")}</>} title={t("portfolioAdd")} triggerProps={{ size: "sm", variant: "secondary" }}><PortfolioForm /></Dialog>}>{t("portfolio")}</CardTitle>
          {p.portfolio_items.length ? <ul className="divide-y divide-line">
            {p.portfolio_items.map((item) => {
              const image = publicImage("portfolio", item.image_path);
              return <li key={item.id} className="flex items-center gap-4 py-3">
                <span className="relative h-14 w-20 shrink-0 overflow-hidden rounded-control bg-lilac">{image && <Image src={image} alt="" fill sizes="5rem" className="object-cover" />}</span>
                <span className="min-w-0 flex-1"><strong className="block truncate">{item.title}</strong><span className="block truncate text-sm text-slate">{item.description ?? item.url}</span></span>
                <ConfirmAction action={removePortfolioItem} fields={{ id: item.id }} title={t("portfolioRemove")} description={item.title} confirm={t("remove")} success={t("removed")} triggerProps={{ size: "icon", "aria-label": t("removeName", { name: item.title }) }} trigger={<Trash2 className="size-4" aria-hidden />} />
              </li>;
            })}
          </ul> : <p className="text-sm text-slate">{t("portfolioEmpty")}</p>}
        </Card>
      </div>
    </>
  );
}
