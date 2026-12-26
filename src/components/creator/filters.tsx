"use client";

import { ChevronDown, LoaderCircle, Lock, Search, SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { activeFilterCount, toQuery, type SearchFilters } from "@/features/search/params";
import { Link, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { CATEGORIES, CURRENCIES, FOLLOWER_RANGE_KEYS, PLATFORM_NAMES, PLATFORMS, SORTS } from "@/lib/constants";
import type { Option } from "@/lib/format";

const field = "h-10 w-full appearance-none truncate rounded-control border border-field/70 bg-white pl-3 pr-9 text-sm disabled:bg-mist disabled:text-slate";

function Select({ name, label, value, options, any, disabled }: { name: string; label: string; value?: string; options: Option[]; any?: string; disabled?: boolean }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      <span className="relative block">
        <select name={name} defaultValue={value ?? ""} disabled={disabled} className={field}>
          {any && <option value="">{any}</option>}
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-slate" aria-hidden />
      </span>
    </label>
  );
}

function NumberInput({ name, label, value, disabled, step = 1, max }: { name: string; label: string; value?: number; disabled?: boolean; step?: number; max?: number }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      <input type="number" inputMode="decimal" min={0} max={max} step={step} name={name} defaultValue={value ?? ""} disabled={disabled}
        className="h-10 w-full rounded-control border border-field/70 bg-white px-3 text-sm disabled:bg-mist" />
    </label>
  );
}

function Gate({ locked, plan, children }: { locked: boolean; plan: string; children: ReactNode }) {
  const t = useTranslations("explore");
  return (
    <fieldset className="space-y-4 border-t border-line pt-5">
      <legend className="sr-only">{t("planFilters", { plan })}</legend>
      {locked && (
        <p className="flex items-start gap-2 rounded-control bg-lilac px-3 py-2.5 text-sm">
          <Lock className="mt-0.5 size-4 shrink-0 text-iris" aria-hidden />
          <span>{t.rich("locked", { plan, link: (c) => <Link href="/pricing" className="font-semibold text-iris-dark underline">{c}</Link> })}</span>
        </p>
      )}
      {children}
    </fieldset>
  );
}

/** Filters live in the URL. Every change queries the database again; results can be shared and bookmarked. */
export function Filters({ filters, countries, languages, access, children }: {
  filters: SearchFilters; countries: Option[]; languages: Option[]; access: { advanced: boolean; extended: boolean }; children: ReactNode;
}) {
  const t = useTranslations("explore");
  const o = useTranslations("options");
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [version, setVersion] = useState(0);
  const count = activeFilterCount(filters);

  const apply = (delay = 0) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (!form.current) return;
      const query = Object.fromEntries([...new FormData(form.current)].filter(([k, v]) => v !== "" && !(k === "sort" && v === "relevant") && !(k === "currency" && v === "EUR"))) as Record<string, string>;
      start(() => router.replace({ pathname: "/explore", query }, { scroll: false }));
    }, delay);
  };
  const reset = () => {
    clearTimeout(timer.current);
    start(() => router.replace("/explore", { scroll: false }));
    setVersion((v) => v + 1);
  };

  return (
    <form ref={form} key={version} role="search" onSubmit={(e) => { e.preventDefault(); setOpen(false); apply(); }}
      onChange={(e) => { const field: EventTarget = e.target; apply(field instanceof HTMLInputElement && field.type !== "checkbox" ? 400 : 0); }}>
      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-0 flex-1 basis-64">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-slate" aria-hidden />
          <input type="search" name="q" defaultValue={filters.q} maxLength={100} aria-label={t("searchLabel")} placeholder={t("searchPlaceholder")}
            className="h-12 w-full rounded-control border border-field/70 bg-white pr-11 pl-11.5 shadow-soft" />
          {pending && <LoaderCircle className="absolute top-1/2 right-4 -mt-2.5 size-5 animate-spin text-iris" aria-hidden />}
        </div>
        <label className="relative">
          <span className="sr-only">{t("sort")}</span>
          <select name="sort" defaultValue={filters.sort} className="h-12 appearance-none rounded-control border border-field/70 bg-white pr-10 pl-4 text-[0.95rem] font-medium shadow-soft">
            {SORTS.map((s) => <option key={s} value={s}>{o(`sort.${s}`)}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-slate" aria-hidden />
        </label>
        <Button variant="secondary" className="h-12 lg:hidden" aria-expanded={open} aria-controls="filters" onClick={() => setOpen(!open)}>
          <SlidersHorizontal className="size-4" aria-hidden />{t("filters")}{count > 0 && ` (${count})`}
        </Button>
      </div>
      {filters.sort === "price" && <p className="mt-3 text-sm text-slate">{t("priceSortNote", { currency: filters.currency })}</p>}

      <div className="mt-7 grid items-start gap-7 lg:grid-cols-[17rem_1fr]">
        <aside id="filters" aria-label={t("filters")} className={cn("rounded-card border border-line bg-white p-5 shadow-soft lg:block", !open && "hidden")}>
          <div className="space-y-4 pb-5">
            <Select name="platform" label={o("labels.platform")} value={filters.platform} any={t("any.platform")} options={PLATFORMS.map((p) => ({ value: p, label: PLATFORM_NAMES[p] }))} />
            <Select name="category" label={o("labels.category")} value={filters.category} any={t("any.category")} options={CATEGORIES.map((c) => ({ value: c, label: o(`categories.${c}`) }))} />
            <Select name="followers" label={o("labels.followers")} value={filters.followers} any={t("any.followers")} options={FOLLOWER_RANGE_KEYS.map((r) => ({ value: r, label: o(`followers.${r}`) }))} />
            <Select name="country" label={o("labels.country")} value={filters.country} any={t("any.country")} options={countries} />
            <Select name="language" label={o("labels.language")} value={filters.language} any={t("any.language")} options={languages} />
          </div>
          <Gate locked={!access.advanced} plan="Pro">
            <div className="grid grid-cols-2 gap-3">
              <NumberInput name="minBudget" label={t("minBudget")} value={filters.minBudget} disabled={!access.advanced} />
              <NumberInput name="maxBudget" label={t("maxBudget")} value={filters.maxBudget} disabled={!access.advanced} />
            </div>
            <Select name="currency" label={o("labels.currency")} value={filters.currency} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
            <p className="text-sm text-slate">{t("budgetNote")}</p>
            <NumberInput name="engagement" label={t("minEngagement")} value={filters.engagement} disabled={!access.advanced} step={0.1} max={100} />
          </Gate>
          <div className="h-5" />
          <Gate locked={!access.extended} plan="Business">
            <NumberInput name="views" label={t("minViews")} value={filters.views} disabled={!access.extended} step={100} />
            <label className={cn("flex items-start gap-2.5 text-sm", !access.extended && "text-slate")}>
              <input type="checkbox" name="verified" value="true" defaultChecked={filters.verified === "true"} disabled={!access.extended} className="mt-0.5 size-4 accent-iris" />{t("verifiedOnly")}
            </label>
          </Gate>
          <Button variant="ghost" size="sm" className="mt-5 w-full" onClick={reset} disabled={Object.keys(toQuery(filters)).length === 0}><X className="size-4" aria-hidden />{t("reset")}</Button>
        </aside>
        <div className={cn("min-w-0 transition-opacity", pending && "opacity-50")} aria-busy={pending}>{children}</div>
      </div>
    </form>
  );
}
