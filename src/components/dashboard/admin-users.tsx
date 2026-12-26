import { Search } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/dialog";
import { SelectField, TextArea, TextField } from "@/components/ui/form";
import { Badge, Card, PageHeader } from "@/components/ui/misc";
import { Pagination } from "@/components/ui/pagination";
import { grantPlan, removeUser, setModeration, setUserStatus } from "@/features/admin/actions";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/auth";
import { countryName, day } from "@/lib/format";
import { PLANS } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";

type Search = Record<string, string | string[] | undefined>;
const pick = <T extends string>(value: unknown, allowed: readonly T[]) => allowed.find((a) => a === value);

/** One table for both /admin/users (everyone) and /admin/moderation (creator profiles). */
export async function AdminUsers({ search, mode }: { search: Search; mode: "users" | "moderation" }) {
  await requireAdmin();
  const [t, b, locale, db] = await Promise.all([getTranslations("admin"), getTranslations("billing.plans"), getLocale(), createClient()]);
  const q = typeof search.q === "string" ? search.q.slice(0, 100) : "";
  const type = mode === "moderation" ? "creator" : pick(search.type, ["creator", "brand"] as const);
  const status = pick(search.status, ["active", "suspended"] as const);
  const moderation = pick(search.moderation, ["visible", "hidden"] as const);
  const page = Math.max(1, Math.floor(Number(search.page)) || 1);
  const { data, error } = await db.rpc("admin_list_users", { p_query: q || undefined, p_type: type, p_status: status, p_moderation: moderation, p_page: page });
  if (error) throw new Error(error.message);
  const query = Object.fromEntries(Object.entries({ q, type: mode === "users" ? type : undefined, status, moderation }).filter((e): e is [string, string] => Boolean(e[1])));
  const select = "h-11 rounded-control border border-field/70 bg-white px-3 text-sm";
  const why = <TextArea name="reason" label={t("reason")} rows={3} maxLength={1000} required />;
  return (
    <>
      <PageHeader title={t(`nav.${mode}`)} description={t(`${mode}Hint`)} />
      <form className="mb-5 flex flex-wrap gap-3">
        <input type="search" name="q" defaultValue={q} aria-label={t("search")} placeholder={t("search")} className={`${select} min-w-0 flex-1 basis-56`} />
        {mode === "users" ? <>
          <select name="type" defaultValue={type ?? ""} aria-label={t("type")} className={select}><option value="">{t("allTypes")}</option><option value="creator">{t("creator")}</option><option value="brand">{t("brand")}</option></select>
          <select name="status" defaultValue={status ?? ""} aria-label={t("status")} className={select}><option value="">{t("allStatuses")}</option><option value="active">{t("active")}</option><option value="suspended">{t("suspended")}</option></select>
        </> : <select name="moderation" defaultValue={moderation ?? ""} aria-label={t("status")} className={select}><option value="">{t("allStatuses")}</option><option value="visible">{t("visible")}</option><option value="hidden">{t("hidden")}</option></select>}
        <Button type="submit" variant="secondary"><Search className="size-4" aria-hidden />{t("apply")}</Button>
      </form>
      <Card className="relative overflow-x-auto p-0 sm:p-0">
        <table className="w-full min-w-[60rem] text-left text-sm">
          <thead className="border-b border-line text-slate"><tr>{["account", "type", "status", "plan", "reports", "joined"].map((h) => <th key={h} scope="col" className="px-4 py-3 font-medium">{t(`columns.${h}`)}</th>)}<th scope="col" className="px-4 py-3"><span className="sr-only">{t("columns.actions")}</span></th></tr></thead>
          <tbody className="divide-y divide-line">
            {data.map((u) => {
              const name = u.public_name ?? `${u.first_name} ${u.last_name}`;
              return (
                <tr key={u.id} className="align-top">
                  <td className="max-w-72 px-4 py-3"><strong className="block truncate">{u.username && u.is_published ? <Link href={`/creators/${u.username}`} className="hover:underline">{name}</Link> : name}</strong><span className="block truncate text-slate">{u.email}</span><span className="flex gap-1.5 pt-1 empty:hidden">{u.is_admin && <Badge tone="dark">{t("administrator")}</Badge>}{u.is_demo && <Badge>{t("demo")}</Badge>}</span></td>
                  <td className="px-4 py-3">{t(u.account_type)}<span className="block text-slate">{countryName(locale, u.country)}</span></td>
                  <td className="space-y-1 px-4 py-3"><Badge tone={u.status === "active" ? "good" : "bad"}>{t(u.status)}</Badge>{u.account_type === "creator" && <span className="block"><Badge tone={u.moderation_status === "hidden" ? "bad" : u.is_published ? "brand" : "neutral"}>{t(u.moderation_status === "hidden" ? "hidden" : u.is_published ? "published" : "draft")}</Badge></span>}</td>
                  <td className="px-4 py-3">{b(`${u.plan}.name`)}</td>
                  <td className="px-4 py-3 tabular-nums">{u.report_count > 0 ? <Link href={`/admin/reports?user=${u.id}`} className="font-semibold text-bad hover:underline">{u.report_count}</Link> : 0}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{day(locale, u.created_at)}</td>
                  <td className="px-2 py-2"><div className="flex justify-end">
                    {!u.is_admin && u.account_type === "creator" && <ConfirmAction action={setModeration} fields={{ user: u.id, status: u.moderation_status === "hidden" ? "visible" : "hidden" }} danger={u.moderation_status !== "hidden"} trigger={t(u.moderation_status === "hidden" ? "show" : "hide")} title={t(u.moderation_status === "hidden" ? "showTitle" : "hideTitle", { name })} description={t("moderationBody")} confirm={t(u.moderation_status === "hidden" ? "show" : "hide")} success={t("done")} triggerProps={{ variant: "ghost" }}>{why}</ConfirmAction>}
                    {mode === "users" && <ConfirmAction action={grantPlan} fields={{ user: u.id }} danger={false} trigger={t("plan")} title={t("planTitle", { name })} description={t("planBody")} confirm={t("savePlan")} success={t("done")} triggerProps={{ variant: "ghost" }}>
                      <SelectField name="plan" label={t("columns.plan")} defaultValue={u.plan} options={PLANS.map((p) => ({ value: p, label: b(`${p}.name`) }))} /><TextField name="until" type="date" label={t("until")} optional /></ConfirmAction>}
                    {!u.is_admin && <ConfirmAction action={setUserStatus} fields={{ user: u.id, status: u.status === "active" ? "suspended" : "active" }} danger={u.status === "active"} trigger={t(u.status === "active" ? "suspend" : "reinstate")} title={t(u.status === "active" ? "suspendTitle" : "reinstateTitle", { name })} description={t(u.status === "active" ? "suspendBody" : "reinstateBody")} confirm={t(u.status === "active" ? "suspend" : "reinstate")} success={t("done")} triggerProps={{ variant: "ghost" }}>{why}</ConfirmAction>}
                    {!u.is_admin && mode === "users" && <ConfirmAction action={removeUser} fields={{ user: u.id }} trigger={t("delete")} title={t("deleteTitle", { name })} description={t("deleteBody")} confirm={t("delete")} success={t("done")}>{why}</ConfirmAction>}
                  </div></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {data.length === 0 && <p className="p-8 text-center text-slate">{t("none")}</p>}
      </Card>
      <Pagination page={page} pages={Math.ceil((data[0]?.total_count ?? 0) / 25)} pathname={`/admin/${mode}`} query={query} />
    </>
  );
}
