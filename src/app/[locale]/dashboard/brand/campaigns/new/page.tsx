import { getTranslations } from "next-intl/server";
import { CampaignForm } from "@/components/campaigns/campaign-form";
import { ButtonLink } from "@/components/ui/button";
import { Card, Notice, PageHeader } from "@/components/ui/misc";
import { requireType } from "@/lib/auth";

export default async function NewCampaignPage() {
  const account = await requireType("brand");
  const t = await getTranslations("campaigns");
  return (
    <>
      <PageHeader title={t("create")} />
      {account.limits.campaigns ? <Card className="max-w-3xl"><CampaignForm currency={account.profile.currency} /></Card>
        : <Notice className="flex flex-wrap items-center justify-between gap-3">{t("locked")}<ButtonLink href="/pricing" size="sm">{t("upgrade")}</ButtonLink></Notice>}
    </>
  );
}
