import { SearchX, ServerCrash } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { CreatorCard, CreatorCardSkeleton } from "@/components/creator/creator-card";
import { Filters } from "@/components/creator/filters";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { Pagination } from "@/components/ui/pagination";
import { getSavedIds, PAGE_SIZE, searchCreators } from "@/features/creators/queries";
import { parseSearch, toQuery, type SearchFilters } from "@/features/search/params";
import { getAccount } from "@/lib/auth";
import { COUNTRIES, LANGUAGES } from "@/lib/constants";
import { countryOptions, languageOptions } from "@/lib/format";
import { pageMetadata } from "@/lib/metadata";
import { PLAN_LIMITS } from "@/lib/plans";

export async function generateMetadata({ params }: PageProps<"/[locale]/explore">): Promise<Metadata> {
  return pageMetadata((await params).locale, "explore", "/explore");
}

export default async function ExplorePage({ params, searchParams }: PageProps<"/[locale]/explore">) {
  const { locale } = await params;
  const filters = parseSearch(await searchParams);
  const [t, account] = await Promise.all([getTranslations("explore"), getAccount()]);
  const limits = PLAN_LIMITS[account?.plan ?? "free"];
  return (
    <div className="shell py-10">
      <h1 className="text-3xl font-semibold sm:text-4xl">{t("title")}</h1>
      <p className="mt-2 mb-7 max-w-[60ch] text-lg text-slate">{t("subtitle")}</p>
      <Filters filters={filters} countries={countryOptions(locale, COUNTRIES)} languages={languageOptions(locale, LANGUAGES)}
        access={{ advanced: limits.advancedSearch, extended: limits.extendedSearch }}>
        <Suspense key={JSON.stringify(filters)} fallback={<div className="grid gap-5 pt-10 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <CreatorCardSkeleton key={i} />)}</div>}>
          <Results filters={filters} />
        </Suspense>
      </Filters>
    </div>
  );
}

async function Results({ filters }: { filters: SearchFilters }) {
  const [t, { creators, total, failed }, saved] = await Promise.all([getTranslations("explore"), searchCreators(filters), getSavedIds()]);
  if (failed) return <EmptyState icon={ServerCrash} title={t("failed.title")}>{t("failed.body")}</EmptyState>;
  if (creators.length === 0) {
    return <EmptyState icon={SearchX} title={t("empty.title")} action={<ButtonLink href="/explore" variant="secondary">{t("reset")}</ButtonLink>}>{t("empty.body")}</EmptyState>;
  }
  return (
    <>
      <p role="status" className="mb-4 font-medium text-slate">{t("count", { count: total })}. <span className="font-normal">{t("selfReportedNote")}</span></p>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {creators.map((c) => <CreatorCard key={c.user_id} creator={c} saved={saved?.has(c.user_id)} canSave={saved !== null} />)}
      </div>
      <Pagination page={filters.page} pages={Math.ceil(total / PAGE_SIZE)} pathname="/explore" query={toQuery(filters)} />
    </>
  );
}
