import { BadgeCheck, Check, PencilLine, PlugZap, type LucideIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { CreatorCard } from "@/components/creator/creator-card";
import { Faq } from "@/components/marketing/faq";
import { HeroBrief } from "@/components/marketing/hero-brief";
import { PlanCards } from "@/components/marketing/plan-cards";
import { ButtonLink } from "@/components/ui/button";
import { PlatformIcon } from "@/components/ui/platform-icon";
import { getFeaturedCreators, getPlatformStats, getSavedIds } from "@/features/creators/queries";
import { Link } from "@/i18n/navigation";
import { getAccount } from "@/lib/auth";
import { COUNTRIES, PLATFORM_NAMES, PLATFORMS } from "@/lib/constants";
import { countryOptions, plainNumber } from "@/lib/format";

const LABELS: { key: string; icon: LucideIcon }[] = [
  { key: "self_reported", icon: PencilLine }, { key: "connected", icon: PlugZap }, { key: "verified", icon: BadgeCheck },
];

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  const [t, account, featured, stats, saved] = await Promise.all([getTranslations("home"), getAccount(), getFeaturedCreators(), getPlatformStats(), getSavedIds()]);
  return (
    <>
      <HeroBrief countries={countryOptions(locale, COUNTRIES)} signedIn={Boolean(account)} />

      <section aria-label={t("networks.label")} className="border-b border-line bg-white">
        <div className="shell flex flex-wrap items-center gap-x-10 gap-y-4 py-6">
          <ul className="flex flex-wrap gap-x-8 gap-y-3">
            {PLATFORMS.map((p) => <li key={p} className="flex items-center gap-2.5 text-lg font-semibold"><PlatformIcon platform={p} className="size-6" />{PLATFORM_NAMES[p]}</li>)}
          </ul>
          {stats && stats.creators >= 10 && <p className="text-slate md:ml-auto">{t("stats", { creators: plainNumber(locale, stats.creators), countries: stats.countries })}</p>}
        </div>
      </section>

      {featured.length > 0 && (
        <section className="shell py-20">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-3xl font-semibold sm:text-4xl">{t("featured.title")}</h2>
            <Link href="/explore" className="font-semibold text-iris-dark underline-offset-4 hover:underline">{t("featured.all")}</Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((c) => <CreatorCard key={c.user_id} creator={c} saved={saved?.has(c.user_id)} canSave={saved !== null} />)}
          </div>
          <p className="mt-6 text-sm text-slate">{t("featured.note")} {featured.some((c) => c.is_demo) && t("featured.demo")}</p>
        </section>
      )}

      <section className="bg-white py-20">
        <div className="shell">
          <h2 className="max-w-2xl text-3xl font-semibold sm:text-4xl">{t("how.title")}</h2>
          <ol className="mt-12 grid gap-10 md:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {(t.raw("how.steps") as { title: string; body: string }[]).map((step, i) => (
              <li key={step.title} className="relative border-t-2 border-iris pt-5">
                <span className="font-display text-5xl font-semibold text-iris" aria-hidden>{i + 1}</span>
                <h3 className="mt-3 text-xl font-semibold">{step.title}</h3>
                <p className="mt-2 leading-relaxed text-slate">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="shell grid gap-5 py-20 lg:grid-cols-[1.25fr_1fr]">
        {(["brands", "creators"] as const).map((who) => (
          <div key={who} className={who === "brands" ? "on-dark stage rounded-frame p-8 text-white sm:p-12" : "rounded-frame bg-lilac p-8 sm:p-12"}>
            <h2 className="text-3xl font-semibold">{t(`benefits.${who}.title`)}</h2>
            <ul className="mt-7 space-y-5">
              {(t.raw(`benefits.${who}.items`) as { title: string; body: string }[]).map((item) => (
                <li key={item.title} className="flex gap-3.5">
                  <Check className={who === "brands" ? "mt-1 size-5 shrink-0 text-[#a99bff]" : "mt-1 size-5 shrink-0 text-iris"} aria-hidden />
                  <p className={who === "brands" ? "text-haze" : "text-slate"}><strong className={who === "brands" ? "text-white" : "text-ink"}>{item.title}</strong> {item.body}</p>
                </li>
              ))}
            </ul>
            {!account && <ButtonLink href={{ pathname: "/register", query: { type: who === "brands" ? "brand" : "creator" } }} variant={who === "brands" ? "light" : "primary"} className="mt-9">{t(`benefits.${who}.cta`)}</ButtonLink>}
          </div>
        ))}
      </section>

      <section className="shell grid gap-10 pb-20 lg:grid-cols-[1fr_1.4fr] lg:items-start">
        <div>
          <h2 className="text-3xl font-semibold sm:text-4xl">{t("labels.title")}</h2>
          <p className="mt-4 max-w-[52ch] text-lg leading-relaxed text-slate">{t("labels.body")}</p>
        </div>
        <dl className="divide-y divide-line rounded-card border border-line bg-white shadow-soft">
          {LABELS.map(({ key, icon: Icon }) => (
            <div key={key} className="grid gap-x-6 gap-y-1 p-6 sm:grid-cols-[12rem_1fr]">
              <dt className="flex items-center gap-2.5 font-semibold"><Icon className="size-5 text-iris" aria-hidden />{t(`labels.${key}.name`)}</dt>
              <dd className="text-slate">{t(`labels.${key}.body`)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="pricing" className="bg-white py-20">
        <div className="shell">
          <h2 className="text-3xl font-semibold sm:text-4xl">{t("pricing.title")}</h2>
          <p className="mt-3 mb-10 max-w-[60ch] text-lg text-slate">{t("pricing.body")}</p>
          <PlanCards account={account} />
        </div>
      </section>

      <section className="shell grid gap-10 py-20 lg:grid-cols-[1fr_1.8fr]">
        <h2 className="text-3xl font-semibold sm:text-4xl">{t("faq.title")}</h2>
        <Faq />
      </section>

      {!account && (
        <section className="shell pb-20">
          <div className="on-dark brand-gradient flex flex-wrap items-center justify-between gap-8 rounded-frame px-8 py-12 text-white sm:px-14">
            <h2 className="max-w-xl text-3xl font-semibold sm:text-4xl">{t("cta.title")}</h2>
            <ButtonLink href="/register" size="lg" variant="light">{t("cta.button")}</ButtonLink>
          </div>
        </section>
      )}
    </>
  );
}
