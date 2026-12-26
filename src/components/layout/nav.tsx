"use client";

import { Menu, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

export function NavLink({ href, label, block }: { href: string; label: string; block?: boolean }) {
  const path = usePathname();
  const active = href === "/" ? path === "/" : path.startsWith(href);
  return (
    <Link href={href} aria-current={active ? "page" : undefined}
      className={cn("rounded-control font-medium transition-colors hover:text-white", block ? "py-3 text-lg" : "px-3 py-2 text-[0.95rem]", active ? "text-white" : "text-haze")}>
      {label}
    </Link>
  );
}

export function MobileMenu({ children }: { children: ReactNode }) {
  const t = useTranslations("common.nav");
  const path = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null); // the menu closes itself when the page changes
  const open = openOn === path;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenOn(null);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <>
      <button type="button" aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? t("closeMenu") : t("openMenu")}
        onClick={() => setOpenOn(open ? null : path)} className="-mr-2 grid size-11 place-items-center rounded-control">
        {open ? <X /> : <Menu />}
      </button>
      <div id="mobile-menu" hidden={!open} className="absolute inset-x-0 top-16 max-h-[calc(100dvh-4rem)] overflow-y-auto bg-navy px-5 pb-6 shadow-lift sm:px-8">{children}</div>
    </>
  );
}
