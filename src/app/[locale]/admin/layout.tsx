import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AdminNav } from "@/components/dashboard/admin-nav";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { Logo } from "@/components/ui/logo";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const account = await requireAdmin();
  const t = await getTranslations("admin");
  return (
    <div className="min-h-dvh">
      <header className="on-dark bg-navy text-white">
        <div className="shell flex h-16 items-center gap-4"><Link href="/" aria-label="Influencer Finder"><Logo dark /></Link><span className="hidden rounded-full bg-white/12 px-3 py-1 text-sm font-semibold sm:inline">{t("title")}</span>
          <div className="ml-auto flex items-center gap-3"><LocaleSwitcher dark signedIn /><Link href={`/dashboard/${account.profile.account_type}`} className="text-sm font-semibold whitespace-nowrap text-haze hover:text-white"><span className="sm:hidden">{t("exitShort")}</span><span className="hidden sm:inline">{t("exit")}</span></Link></div></div>
        <AdminNav label={t("title")} items={(["", "users", "moderation", "reports", "subscriptions", "support", "audit"] as const).map((key) => ({ href: key ? `/admin/${key}` : "/admin", label: t(`nav.${key || "overview"}`) }))} />
      </header>
      <main className="shell py-9">{children}</main>
    </div>
  );
}
