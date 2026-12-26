import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PlanCards } from "@/components/marketing/plan-cards";
import { Notice } from "@/components/ui/misc";
import { getAccount } from "@/lib/auth";
import { pageMetadata } from "@/lib/metadata";
import { isBillingConfigured } from "@/lib/stripe/server";

export async function generateMetadata({ params }: PageProps<"/[locale]/pricing">): Promise<Metadata> {
  return pageMetadata((await params).locale, "pricing", "/pricing");
}

export default async function PricingPage() {
  const [t, b, account] = await Promise.all([getTranslations("pages.pricing"), getTranslations("billing"), getAccount()]);
  return (
    <div className="shell py-16">
      <h1 className="text-4xl font-semibold sm:text-5xl">{t("title")}</h1>
      <p className="mt-4 mb-10 max-w-[60ch] text-lg leading-relaxed text-slate">{t("body")}</p>
      {!isBillingConfigured() && <Notice tone="warn" className="mb-8">{b("notConfigured")}</Notice>}
      <PlanCards account={account} />
      <p className="mt-8 max-w-[75ch] text-sm leading-relaxed text-slate">{t("note")}</p>
    </div>
  );
}
