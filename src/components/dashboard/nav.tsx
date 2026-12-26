"use client";

import { AtSign, Bell, Handshake, Heart, LayoutDashboard, LogOut, Megaphone, MessageSquare, Search, Settings, ShieldCheck, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { MobileMenu } from "@/components/layout/nav";
import { Logo } from "@/components/ui/logo";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import type { AccountType } from "@/lib/constants";

const ITEMS = {
  creator: [["", "overview", LayoutDashboard], ["/profile", "profile", UserRound], ["/social-accounts", "social", AtSign], ["/collaborations", "collaborations", Handshake], ["/messages", "messages", MessageSquare], ["/settings", "settings", Settings]],
  brand: [["", "overview", LayoutDashboard], ["/profile", "company", UserRound], ["/favorites", "favorites", Heart], ["/campaigns", "campaigns", Megaphone], ["/collaborations", "collaborations", Handshake], ["/messages", "messages", MessageSquare], ["/settings", "settings", Settings]],
} as const;

export function DashboardNav({ type, isAdmin, unread, name, logout }: { type: AccountType; isAdmin: boolean; unread: number; name: string; logout: () => Promise<void> }) {
  const t = useTranslations("account.nav");
  const path = usePathname();
  const base = `/dashboard/${type}`;
  const item = "flex items-center gap-3 rounded-control px-3 py-2.5 font-medium transition-colors";
  const links = (
    <>
      <nav aria-label={t("label")} className="space-y-1">
        {ITEMS[type].map(([suffix, key, Icon]) => {
          const href = base + suffix;
          const active = suffix ? path.startsWith(href) : path === href;
          return (
            <Link key={key} href={href} aria-current={active ? "page" : undefined} className={cn(item, active ? "bg-white text-navy" : "text-haze hover:bg-white/8 hover:text-white")}>
              <Icon className={cn("size-5", active && "text-iris")} aria-hidden />{t(key)}
              {key === "messages" && unread > 0 && <span className="ml-auto rounded-full bg-iris px-2 py-0.5 text-xs font-bold text-white">{unread}<span className="sr-only"> {t("unread")}</span></span>}
            </Link>
          );
        })}
        <Link href="/dashboard/notifications" className={cn(item, "lg:hidden", path === "/dashboard/notifications" ? "bg-white text-navy" : "text-haze")}><Bell className="size-5" aria-hidden />{t("notifications")}</Link>
        {type === "brand" && <Link href="/explore" className={cn(item, "text-haze hover:bg-white/8 hover:text-white")}><Search className="size-5" aria-hidden />{t("explore")}</Link>}
        {isAdmin && <Link href="/admin" className={cn(item, "text-haze hover:bg-white/8 hover:text-white")}><ShieldCheck className="size-5" aria-hidden />{t("admin")}</Link>}
      </nav>
      <div className="mt-6 border-t border-white/12 pt-4 lg:mt-auto">
        <p className="truncate px-3 text-sm text-haze">{name}</p>
        <form action={logout}><button type="submit" className={cn(item, "mt-1 w-full text-haze hover:bg-white/8 hover:text-white")}><LogOut className="size-5" aria-hidden />{t("logout")}</button></form>
      </div>
    </>
  );
  return (
    <div className="on-dark sticky top-0 z-30 bg-navy text-white lg:h-dvh">
      <div className="flex h-16 items-center justify-between px-5 sm:px-8 lg:px-6"><Link href="/" aria-label="Influencer Finder"><Logo dark /></Link>
        <div className="lg:hidden"><MobileMenu>{links}<div className="mt-2"><LocaleSwitcher dark signedIn /></div></MobileMenu></div></div>
      <div className="hidden h-[calc(100dvh-4rem)] flex-col overflow-y-auto px-3.5 pt-4 pb-5 lg:flex">{links}</div>
    </div>
  );
}
