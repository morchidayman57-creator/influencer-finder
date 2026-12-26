import { getLocale, getTranslations } from "next-intl/server";
import { Badge, Card, Notice, PageHeader, Stat } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth";
import { day } from "@/lib/format";
import { effectivePlan } from "@/lib/plans";
import { isBillingConfigured } from "@/lib/stripe/server";
import { createClient } from "@/lib/supabase/server";

export default async function SubscriptionsPage() {
  await requireAdmin();
  const [t, b, locale, db] = await Promise.all([getTranslations("admin"), getTranslations("billing"), getLocale(), createClient()]);
  const { data, error } = await db.from("subscriptions").select("*, profiles(first_name, last_name, account_type)").neq("status", "inactive").order("updated_at", { ascending: false }).limit(200);
  if (error) throw new Error(error.message);
  const tally = (plan: string, source: string) => data.filter((s) => s.source === source && effectivePlan(s) === plan).length;
  return (
    <>
      <PageHeader title={t("nav.subscriptions")} description={t("subscriptionsHint")} />
      {!isBillingConfigured() && <Notice tone="warn" className="mb-6">{b("notConfigured")}</Notice>}
      <dl className="mb-6 grid gap-4 sm:grid-cols-3"><Stat label={t("payingPro")} value={tally("pro", "stripe")} /><Stat label={t("payingBusiness")} value={tally("business", "stripe")} /><Stat label={t("complimentary")} value={tally("pro", "manual") + tally("business", "manual")} /></dl>
      <Card className="relative overflow-x-auto p-0 sm:p-0">
        <table className="w-full min-w-[44rem] text-left text-sm">
          <thead className="border-b border-line text-slate"><tr>{["account", "plan", "status", "source", "periodEnd"].map((h) => <th key={h} scope="col" className="px-4 py-3 font-medium">{t(`columns.${h}`)}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">{data.map((s) => <tr key={s.user_id}><td className="px-4 py-3 font-medium">{s.profiles?.first_name} {s.profiles?.last_name}</td><td className="px-4 py-3">{b(`plans.${s.plan}.name`)}</td>
            <td className="px-4 py-3"><Badge tone={effectivePlan(s) === "free" ? "neutral" : s.status === "past_due" ? "warn" : "good"}>{b.has(`status.${s.status}`) ? b(`status.${s.status}`) : s.status}</Badge></td><td className="px-4 py-3">{t(`source.${s.source}`)}</td><td className="px-4 py-3">{s.current_period_end ? day(locale, s.current_period_end) : "–"}</td></tr>)}</tbody>
        </table>
        {data.length === 0 && <p className="p-8 text-center text-slate">{t("noSubscriptions")}</p>}
      </Card>
    </>
  );
}
