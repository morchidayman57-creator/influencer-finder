"use client";

import { Globe } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Suspense, useTransition } from "react";
import { saveLocale } from "@/features/account/actions";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { cn } from "@/lib/cn";

const NAMES: Record<Locale, string> = { en: "English", fr: "Français" };

function Switcher({ dark, signedIn }: { dark?: boolean; signedIn: boolean }) {
  const t = useTranslations("common.nav");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const [pending, start] = useTransition();
  return (
    <label className={cn("relative inline-flex h-9 items-center rounded-control text-sm font-medium", dark ? "text-haze hover:text-white" : "text-slate hover:text-ink")}>
      <Globe className="pointer-events-none absolute left-2.5 size-4" aria-hidden />
      <span className="sr-only">{t("language")}</span>
      <select value={locale} disabled={pending} className="h-full appearance-none rounded-control bg-transparent pr-2.5 pl-8.5"
        onChange={(event) => {
          const next = event.target.value as Locale;
          start(async () => {
            if (signedIn) await saveLocale(next);
            const query = search.toString();
            router.replace(query ? `${pathname}?${query}` : pathname, { locale: next });
          });
        }}>
        {routing.locales.map((l) => <option key={l} value={l} className="text-ink">{NAMES[l]}</option>)}
      </select>
    </label>
  );
}

export function LocaleSwitcher(props: { dark?: boolean; signedIn: boolean }) {
  return <Suspense><Switcher {...props} /></Suspense>;
}
