import { Flag } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { ConfirmAction } from "@/components/ui/dialog";
import { ActionForm, SubmitButton, TextArea } from "@/components/ui/form";
import { Badge, Card, EmptyState, PageHeader, type Tone } from "@/components/ui/misc";
import { hideReview, updateReport } from "@/features/admin/actions";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { dateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

const TONE: Record<string, Tone> = { open: "bad", reviewing: "warn", resolved: "good", dismissed: "neutral" };

export default async function ReportsPage({ searchParams }: PageProps<"/[locale]/admin/reports">) {
  const admin = await requireAdmin();
  const { view, user } = await searchParams;
  const closed = view === "closed";
  const [t, r, locale, db] = await Promise.all([getTranslations("admin"), getTranslations("common.report.reasons"), getLocale(), createClient()]);
  let query = db.from("reports").select("*, reporter:profiles!reports_reporter_id_fkey(first_name, last_name), reported:profiles!reports_reported_user_id_fkey(id, first_name, last_name)")
    .in("status", closed ? ["resolved", "dismissed"] : ["open", "reviewing"]).order("created_at", { ascending: closed ? false : true }).limit(100);
  if (typeof user === "string" && /^[0-9a-f-]{36}$/.test(user)) query = query.eq("reported_user_id", user);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  const person = (p: { first_name: string; last_name: string } | null) => (p ? `${p.first_name} ${p.last_name}` : t("deletedUser"));
  return (
    <>
      <PageHeader title={t("nav.reports")} description={t("reportsHint")} actions={<nav className="flex gap-1.5">{[["", "openReports"], ["?view=closed", "closedReports"]].map(([q, key]) => <Link key={key} href={`/admin/reports${q}`} className={cn("rounded-full px-3.5 py-1.5 text-sm font-semibold", (key === "closedReports") === closed ? "bg-navy text-white" : "text-slate hover:bg-lilac")}>{t(key!)}</Link>)}</nav>} />
      {data.length ? <ul className="space-y-4">{data.map((x) => (
        <li key={x.id}><Card>
          <div className="flex flex-wrap items-center gap-2"><Badge tone={TONE[x.status]}>{t(`reportStatus.${x.status}`)}</Badge><strong>{r(x.reason)}</strong><span className="text-sm text-slate">{t(`targets.${x.target_type}`)}, {dateTime(locale, x.created_at, admin.profile.timezone)}</span></div>
          <p className="mt-2 text-sm text-slate">{t("reportedBy", { reporter: person(x.reporter), reported: person(x.reported) })}</p>
          {x.details && <p className="mt-3 max-w-[70ch] whitespace-pre-line">{x.details}</p>}
          {x.evidence && <blockquote className="mt-3 max-h-60 max-w-[70ch] overflow-y-auto rounded-control bg-mist px-4 py-3 text-sm break-words whitespace-pre-line">{x.evidence}</blockquote>}
          {x.resolution_note && <p className="mt-3 text-sm text-slate">{t("resolution")}: {x.resolution_note}</p>}
          <div className="mt-4 flex flex-wrap gap-2 empty:hidden">
            {x.status === "open" && <ActionForm action={updateReport} success={t("done")}><input type="hidden" name="report" value={x.id} /><input type="hidden" name="status" value="reviewing" /><SubmitButton size="sm" variant="secondary">{t("startReview")}</SubmitButton></ActionForm>}
            {!closed && (["resolved", "dismissed"] as const).map((s) => <ConfirmAction key={s} action={updateReport} fields={{ report: x.id, status: s }} danger={false} trigger={t(s === "resolved" ? "resolve" : "dismiss")} title={t(s === "resolved" ? "resolve" : "dismiss")} description={t("closeBody")} confirm={t(s === "resolved" ? "resolve" : "dismiss")} success={t("done")} triggerProps={{ variant: s === "resolved" ? "primary" : "ghost" }}><TextArea name="note" label={t("resolution")} optional maxLength={2000} /></ConfirmAction>)}
            {x.target_type === "review" && <ActionForm action={hideReview} success={t("done")}><input type="hidden" name="review" value={x.target_id} /><input type="hidden" name="hidden" value="true" /><SubmitButton size="sm" variant="danger-quiet">{t("hideReview")}</SubmitButton></ActionForm>}
            {x.reported && <Link href={`/admin/users?q=${encodeURIComponent(person(x.reported))}`} className="inline-flex h-9 items-center px-3 text-sm font-semibold text-iris-dark hover:underline">{t("openAccount")}</Link>}
          </div>
        </Card></li>))}</ul> : <EmptyState icon={Flag} title={t(closed ? "noClosedReports" : "noReports")} />}
    </>
  );
}
