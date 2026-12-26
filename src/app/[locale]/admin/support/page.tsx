import { LifeBuoy } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm, SubmitButton } from "@/components/ui/form";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/misc";
import { closeSupport } from "@/features/admin/actions";
import { requireAdmin } from "@/lib/auth";
import { dateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export default async function SupportPage() {
  const admin = await requireAdmin();
  const [t, p, locale, db] = await Promise.all([getTranslations("admin"), getTranslations("pages.contact.topics"), getLocale(), createClient()]);
  const { data, error } = await db.from("support_requests").select("*").eq("status", "open").order("priority", { ascending: false }).order("created_at").limit(100);
  if (error) throw new Error(error.message);
  return (
    <>
      <PageHeader title={t("nav.support")} description={t("supportHint")} />
      {data.length ? <ul className="space-y-4">{data.map((s) => (
        <li key={s.id}><Card>
          <div className="flex flex-wrap items-center gap-2"><strong>{s.name}</strong><a href={`mailto:${s.email}`} className="text-iris-dark hover:underline">{s.email}</a><Badge>{p(s.topic)}</Badge>{s.priority && <Badge tone="brand">{t("priority")}</Badge>}<span className="text-sm text-slate">{dateTime(locale, s.created_at, admin.profile.timezone)}</span></div>
          <p className="mt-3 max-w-[70ch] break-words whitespace-pre-line">{s.message}</p>
          <ActionForm action={closeSupport} success={t("done")} className="mt-4"><input type="hidden" name="id" value={s.id} /><SubmitButton size="sm" variant="secondary">{t("closeRequest")}</SubmitButton></ActionForm>
        </Card></li>))}</ul> : <EmptyState icon={LifeBuoy} title={t("noSupport")} />}
    </>
  );
}
