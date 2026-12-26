import { getTranslations } from "next-intl/server";
import { PageHeader, Stat } from "@/components/ui/misc";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const TILES = [["creators", "/admin/users?type=creator"], ["brands", "/admin/users?type=brand"], ["published_creators", "/admin/moderation"], ["new_accounts_7d", "/admin/users"], ["proposals_7d", null], ["messages_7d", null], ["paid_subscriptions", "/admin/subscriptions"], ["open_reports", "/admin/reports"], ["open_support", "/admin/support"], ["suspended", "/admin/users?status=suspended"], ["demo_creators", null]] as const;

export default async function AdminOverview() {
  await requireAdmin();
  const [t, db] = await Promise.all([getTranslations("admin"), createClient()]);
  const { data, error } = await db.rpc("admin_overview");
  if (error) throw new Error(error.message);
  const stats = data as Record<string, number>;
  return (
    <>
      <PageHeader title={t("nav.overview")} description={t("overviewHint")} />
      <dl className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {TILES.map(([key, href]) => <Stat key={key} label={t(`stats.${key}`)} value={stats[key] ?? 0} href={href && <Link href={href} className="hover:underline">{t("open")}</Link>} />)}
      </dl>
    </>
  );
}
