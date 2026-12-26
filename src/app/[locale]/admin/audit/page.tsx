import { getLocale, getTranslations } from "next-intl/server";
import { Card, PageHeader } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth";
import { dateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export default async function AuditPage() {
  const admin = await requireAdmin();
  const [t, locale, db] = await Promise.all([getTranslations("admin"), getLocale(), createClient()]);
  const { data, error } = await db.from("audit_logs").select("*, profiles(first_name, last_name)").order("created_at", { ascending: false }).limit(200);
  if (error) throw new Error(error.message);
  return (
    <>
      <PageHeader title={t("nav.audit")} description={t("auditHint")} />
      <Card className="relative overflow-x-auto p-0 sm:p-0">
        <table className="w-full min-w-[48rem] text-left text-sm">
          <thead className="border-b border-line text-slate"><tr>{["date", "administrator", "action", "target", "detail"].map((h) => <th key={h} scope="col" className="px-4 py-3 font-medium">{t(`columns.${h}`)}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">{data.map((l) => <tr key={l.id} className="align-top"><td className="px-4 py-3 whitespace-nowrap">{dateTime(locale, l.created_at, admin.profile.timezone)}</td><td className="px-4 py-3">{l.profiles ? `${l.profiles.first_name} ${l.profiles.last_name}` : t("deletedUser")}</td><td className="px-4 py-3 font-medium">{l.action}</td><td className="px-4 py-3 text-xs break-all text-slate">{l.target_id}</td>
            <td className="max-w-80 px-4 py-3 break-words text-slate">{Object.entries((l.metadata ?? {}) as Record<string, unknown>).filter(([, v]) => v != null).map(([k, v]) => `${k}: ${v}`).join(", ")}</td></tr>)}</tbody>
        </table>
        {data.length === 0 && <p className="p-8 text-center text-slate">{t("none")}</p>}
      </Card>
    </>
  );
}
