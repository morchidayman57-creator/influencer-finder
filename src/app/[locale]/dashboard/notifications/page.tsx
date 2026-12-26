import { Bell } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { NotificationText } from "@/components/dashboard/notification-text";
import { ActionForm, SubmitButton } from "@/components/ui/form";
import { Card, EmptyState, PageHeader } from "@/components/ui/misc";
import { markAllRead } from "@/features/notifications/actions";
import { requireAccount } from "@/lib/auth";
import { dateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export default async function NotificationsPage() {
  const [t, locale, account, db] = await Promise.all([getTranslations("notifications"), getLocale(), requireAccount(), createClient()]);
  const { data } = await db.from("notifications").select("*").order("created_at", { ascending: false }).limit(100);
  return (
    <>
      <PageHeader title={t("title")} actions={data?.some((n) => !n.read_at) && <ActionForm action={markAllRead}><SubmitButton variant="secondary">{t("markAll")}</SubmitButton></ActionForm>} />
      {data?.length ? (
        <Card className="p-0 sm:p-0"><ul className="divide-y divide-line">
          {data.map((n) => <li key={n.id} className="flex gap-3 px-5 py-4"><span className={`mt-2 size-2 shrink-0 rounded-full ${n.read_at ? "bg-transparent" : "bg-iris"}`} aria-hidden />
            <div className="min-w-0"><NotificationText notification={n} /><p className="mt-0.5 text-sm text-slate">{dateTime(locale, n.created_at, account.profile.timezone)}</p></div></li>)}
        </ul></Card>
      ) : <EmptyState icon={Bell} title={t("empty.title")}>{t("empty.body")}</EmptyState>}
    </>
  );
}
