import { Bell } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { DashboardNav } from "@/components/dashboard/nav";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { logout } from "@/features/auth/actions";
import { Link } from "@/i18n/navigation";
import { requireAccount } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { robots: { index: false } };

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const account = await requireAccount();
  const supabase = await createClient();
  const [t, { data: unread }, { count: alerts }] = await Promise.all([
    getTranslations("account.nav"),
    supabase.rpc("unread_message_count"),
    supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
  ]);
  const type = account.profile.account_type;
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16.5rem_1fr]">
      <LiveRefresh userId={account.id} />
      <DashboardNav type={type} isAdmin={account.isAdmin} unread={unread ?? 0} name={`${account.profile.first_name} ${account.profile.last_name}`} logout={logout} />
      <div className="flex min-w-0 flex-col">
        <div className="hidden h-16 items-center justify-end gap-2 px-8 lg:flex">
          <LocaleSwitcher signedIn />
          <Link href="/dashboard/notifications" className="relative grid size-10 place-items-center rounded-control hover:bg-lilac" aria-label={t("notificationsCount", { count: alerts ?? 0 })}>
            <Bell className="size-5" aria-hidden />
            {(alerts ?? 0) > 0 && <span className="absolute top-1 right-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-bad px-1 text-[0.68rem] font-bold text-white">{alerts! > 99 ? "99+" : alerts}</span>}
          </Link>
        </div>
        <main id="main" className="w-full max-w-[80rem] flex-1 px-5 pt-7 pb-16 sm:px-8 lg:pt-3">{children}</main>
      </div>
    </div>
  );
}
