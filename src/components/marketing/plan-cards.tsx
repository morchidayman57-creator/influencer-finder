import { Check } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { ButtonLink } from "@/components/ui/button";
import { ActionForm, SubmitButton } from "@/components/ui/form";
import { startCheckout } from "@/features/subscriptions/actions";
import type { Account } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { money } from "@/lib/format";
import { PLAN_LIMITS, PLANS } from "@/lib/plans";

export async function PlanCards({ account }: { account: Account | null }) {
  const [t, locale] = await Promise.all([getTranslations("billing"), getLocale()]);
  return (
    <div className="grid items-stretch gap-5 lg:grid-cols-3">
      {PLANS.map((plan) => {
        const limits = PLAN_LIMITS[plan];
        const featured = plan === "pro";
        const current = account?.plan === plan;
        const values = {
          favorites: limits.maxFavorites ?? 0, messages: limits.messagesPerDay, conversations: limits.conversationsPerDay,
          days: limits.analyticsDays, team: limits.maxTeamMembers,
        };
        return (
          <article key={plan} className={cn("flex flex-col rounded-card border p-7", featured ? "border-navy bg-navy text-white shadow-lift" : "border-line bg-white shadow-soft")}>
            <h3 className="text-xl font-semibold">{t(`plans.${plan}.name`)}</h3>
            <p className={cn("mt-1 min-h-12", featured ? "text-haze" : "text-slate")}>{t(`plans.${plan}.for`)}</p>
            <p className="mt-5 flex items-baseline gap-1.5">
              <span className="font-display text-4xl font-semibold tabular-nums">{money(locale, limits.priceEur, "EUR")}</span>
              <span className={featured ? "text-haze" : "text-slate"}>{t("perMonth")}</span>
            </p>
            <ul className="mt-6 mb-8 space-y-3 text-[0.95rem]">
              {(t.raw(`plans.${plan}.features`) as string[]).map((_, i) => (
                <li key={i} className="flex gap-2.5"><Check className={cn("mt-0.5 size-4.5 shrink-0", featured ? "text-[#a99bff]" : "text-iris")} aria-hidden />{t(`plans.${plan}.features.${i}`, values)}</li>
              ))}
            </ul>
            <div className="mt-auto">
              {current ? (
                <p className={cn("grid h-11 place-items-center rounded-control font-semibold", featured ? "bg-white/10" : "bg-lilac text-iris-dark")}>{t("currentPlan")}</p>
              ) : !account ? (
                <ButtonLink href={plan === "free" ? "/register" : { pathname: "/register", query: { plan } }} variant={featured ? "light" : "secondary"} className="w-full">{t(`plans.${plan}.cta`)}</ButtonLink>
              ) : plan === "free" ? (
                <ButtonLink href={`/dashboard/${account.profile.account_type}/settings#billing`} variant="secondary" className="w-full">{t("managePlan")}</ButtonLink>
              ) : (
                <ActionForm action={startCheckout}><input type="hidden" name="plan" value={plan} />
                  <SubmitButton variant={featured ? "light" : "secondary"} className="w-full">{t(`plans.${plan}.cta`)}</SubmitButton></ActionForm>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
