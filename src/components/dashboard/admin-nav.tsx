"use client";

import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

export function AdminNav({ items, label }: { items: { href: string; label: string }[]; label: string }) {
  const path = usePathname();
  return (
    <nav aria-label={label} className="shell flex gap-1 overflow-x-auto">
      {items.map((i) => {
        const active = i.href === "/admin" ? path === "/admin" : path.startsWith(i.href);
        return <Link key={i.href} href={i.href} aria-current={active ? "page" : undefined} className={cn("border-b-3 px-3 py-3 text-sm font-semibold whitespace-nowrap", active ? "border-violet text-white" : "border-transparent text-haze hover:text-white")}>{i.label}</Link>;
      })}
    </nav>
  );
}
