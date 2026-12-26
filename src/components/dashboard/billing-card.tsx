import { getLocale, getTranslations } from "next-intl/server";
import { ButtonLink } from "@/components/ui/button";
import { ActionForm, SubmitButton } from "@/components/ui/form";
import { Badge, Card, CardTitle, Notice, type Tone } from "@/components/ui/misc";
import { openBillingPortal, setCancellation } from "@/features/subscriptions/actions";
import type { Account } from "@/lib/auth";
import { day } from "@/lib/format";
import { isBillingConfigured } from "@/lib/stripe/server";

const TONE: Record<string, Tone> = { active: "good", trialing: "good", past_due: "warn", unpaid: "bad", incomplete: "warn" };

export async function BillingCard({ account, checkoutDone }: { account: Account; checkoutDone: boolean }) {
  const [t, locale] = await Promise.all([getTranslations("billing"), getLocale()]);
  const sub = account.subscription;
  const live = sub?.source === "stripe" && ["active", "trialing", "past_due"].includes(sub.status);
  const end = sub?.current_period_end ? day(locale, sub.current_period_end) : null;
  return (
    <Card id="billing" className="scroll-mt-24">
      <CardTitle aside={sub && sub.status !== "inactive" && <Badge tone={TONE[sub.status] ?? "neutral"}>{t.has(`status.${sub.status}`) ? t(`status.${sub.status}`) : sub.status}</Badge>}>{t("title")}</CardTitle>
      {checkoutDone && account.plan === "free" && <Notice className="mb-5">{t("processing")}</Notice>}
      <p className="font-display text-2xl font-semibold">{t(`plans.${account.plan}.name`)}</p>
      <p className="mt-1 text-slate">
        {sub?.source === "manual" && account.plan !== "free" ? (end ? t("grantedUntil", { date: end }) : t("granted"))
          : live && end ? (sub.cancel_at_period_end ? t("endsOn", { date: end }) : t("renewsOn", { date: end })) : t(`plans.${account.plan}.for`)}
      </p>
      {sub?.status === "past_due" && <Notice tone="warn" className="mt-4">{t("pastDue")}</Notice>}
      {!isBillingConfigured() && <Notice tone="warn" className="mt-4">{t("notConfigured")}</Notice>}
      <div className="mt-5 flex flex-wrap gap-3">
        {!live && <ButtonLink href="/pricing">{t("compare")}</ButtonLink>}
        {sub?.stripe_customer_id && <ActionForm action={openBillingPortal}><SubmitButton variant="secondary">{t("portal")}</SubmitButton></ActionForm>}
        {live && (
          <ActionForm action={setCancellation} success={t("cancelRequested")}>
            <input type="hidden" name="cancel" value={String(!sub.cancel_at_period_end)} />
            <SubmitButton variant={sub.cancel_at_period_end ? "secondary" : "danger-quiet"}>{t(sub.cancel_at_period_end ? "resume" : "cancel")}</SubmitButton>
          </ActionForm>
        )}
      </div>
    </Card>
  );
}
