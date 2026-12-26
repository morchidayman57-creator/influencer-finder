import { UserSearch } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { TermsFields } from "@/components/campaigns/terms-fields";
import { ButtonLink } from "@/components/ui/button";
import { ActionForm, SelectField, SubmitButton, TextField } from "@/components/ui/form";
import { Avatar, Card, EmptyState, Notice, PageHeader } from "@/components/ui/misc";
import { sendProposal } from "@/features/collaborations/actions";
import { getCreator } from "@/features/creators/queries";
import { requireType } from "@/lib/auth";
import { CONTENT_FORMATS, CURRENCIES, PLATFORM_NAMES, type Platform } from "@/lib/constants";
import { currencyOptions, money } from "@/lib/format";
import { publicImage } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";

export default async function NewProposalPage({ searchParams }: PageProps<"/[locale]/dashboard/brand/collaborations/new">) {
  const account = await requireType("brand");
  const { creator: username, campaign } = await searchParams;
  const [t, o, locale, db, creator] = await Promise.all([getTranslations("collaboration"), getTranslations("options.formats"), getLocale(), createClient(), getCreator(typeof username === "string" ? username : "")]);
  if (!creator?.is_visible || creator.contact_preference === "closed") {
    return <><PageHeader title={t("new.title")} /><EmptyState icon={UserSearch} title={t("new.pick")} action={<ButtonLink href="/explore">{t("list.find")}</ButtonLink>}>{t("new.pickBody")}</EmptyState></>;
  }
  const [{ data: brand }, { data: campaigns }] = await Promise.all([
    db.from("brand_profiles").select("company_name").eq("user_id", account.id).single(),
    db.from("campaigns").select("id, name").eq("brand_id", account.id).neq("status", "archived").order("created_at", { ascending: false }),
  ]);
  const platforms = [...new Set(creator.social_accounts.map((s) => s.platform))] as Platform[];
  const selected = campaigns?.find((c) => c.id === campaign);
  return (
    <>
      <PageHeader title={t("new.title")} description={t("new.subtitle")} />
      <div className="max-w-3xl space-y-6">
        {!brand?.company_name && <Notice tone="warn">{t("new.needCompany")} <ButtonLink href="/dashboard/brand/profile" variant="ghost" size="sm" className="underline">{t("new.completeCompany")}</ButtonLink></Notice>}
        <Card>
          <div className="mb-6 flex items-center gap-3.5 border-b border-line pb-5"><Avatar src={publicImage("avatars", creator.avatar_path)} name={creator.display_name!} className="size-12" />
            <div><strong className="block">{creator.display_name}</strong><span className="text-sm text-slate">{creator.price_min != null ? t("new.priceFrom", { price: money(locale, creator.price_min, creator.currency) }) : t("new.priceOnRequest")}</span></div></div>
          <ActionForm action={sendProposal} className="space-y-5">
            <input type="hidden" name="creator_id" value={creator.user_id} />
            <TextField name="campaign_name" label={t("fields.name")} defaultValue={selected?.name} maxLength={120} required />
            {campaigns && campaigns.length > 0 && <SelectField name="campaign_id" label={t("fields.campaign")} defaultValue={selected?.id} placeholder={t("fields.noCampaign")} options={campaigns.map((c) => ({ value: c.id, label: c.name }))} optional />}
            <div className="grid gap-5 sm:grid-cols-2">
              <SelectField name="platform" label={t("fields.platform")} options={platforms.map((p) => ({ value: p, label: PLATFORM_NAMES[p] }))} />
              <SelectField name="content_format" label={t("fields.format")} options={CONTENT_FORMATS.map((f) => ({ value: f, label: o(f) }))} />
            </div>
            <TermsFields values={{ currency: creator.currency }} currencies={currencyOptions(locale, CURRENCIES)} />
            <p className="text-sm text-slate">{t("new.noPayment")}</p>
            <SubmitButton size="lg">{t("new.send")}</SubmitButton>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
