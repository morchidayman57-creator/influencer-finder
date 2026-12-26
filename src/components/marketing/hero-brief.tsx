"use client";

import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { ReelArt } from "@/components/ui/reel-art";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { CATEGORIES, FOLLOWER_RANGE_KEYS, PLATFORM_NAMES, PLATFORMS, type Category } from "@/lib/constants";
import type { Option } from "@/lib/format";

function Blank({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}
      className="field-sizing-content max-w-full appearance-none truncate border-b-2 border-violet bg-transparent px-1 pb-0.5 font-semibold text-white transition-colors hover:border-white hover:bg-white/5 [&>option]:bg-white [&>option]:text-base [&>option]:text-ink">
      {children}
    </select>
  );
}

/** The search is a sentence. Choosing a category lights up its frame, and tapping a frame fills in the sentence. */
export function HeroBrief({ countries, signedIn }: { countries: Option[]; signedIn: boolean }) {
  const t = useTranslations("home.hero");
  const o = useTranslations("options");
  const router = useRouter();
  const [category, setCategory] = useState<Category | "">("travel");
  const [platform, setPlatform] = useState("");
  const [country, setCountry] = useState("");
  const [followers, setFollowers] = useState("");

  const wall = (
    <div role="group" aria-label={t("wallLabel")} className="grid auto-cols-[5.5rem] grid-flow-col gap-3 overflow-x-auto px-5 py-3 sm:px-8 lg:grid-flow-row lg:auto-cols-auto lg:grid-cols-4 lg:gap-4 lg:overflow-visible lg:p-0">
      {CATEGORIES.map((c, i) => {
        const on = c === category;
        return (
          <button key={c} type="button" aria-pressed={on} onClick={() => setCategory(on ? "" : c)} style={{ animationDelay: `${(i % 4) * 70 + Math.floor(i / 4) * 50}ms` }}
            className={cn("frame-in group relative aspect-[9/15] overflow-hidden rounded-frame text-left transition-[transform,opacity,box-shadow] duration-300 lg:nth-[4n+2]:top-8 lg:nth-[4n+4]:top-8",
              on ? "z-10 scale-[1.06] shadow-[0_0_0_3px_#fff,0_24px_60px_-12px_rgb(99_91_255/0.9)]" : category ? "opacity-55 hover:opacity-100" : "opacity-95")}>
            <ReelArt category={c} className="absolute inset-0 size-full" />
            <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-navy/85 to-transparent px-2.5 pt-8 pb-2.5 text-[0.8rem] font-semibold text-white">{o(`categories.${c}`)}
              <span className="mt-1.5 block h-[3px] overflow-hidden rounded-full bg-white/30"><span className={cn("block h-full rounded-full bg-white transition-[width] duration-700", on ? "w-3/4" : "w-0")} /></span>
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <section className="on-dark stage overflow-hidden text-white">
      <div className="mx-auto grid max-w-[76rem] items-center gap-y-8 pt-14 pb-10 lg:grid-cols-[1.08fr_1fr] lg:gap-x-16 lg:px-8 lg:pt-20 lg:pb-28">
        <div className="min-w-0 px-5 sm:px-8 lg:px-0">
          <h1 className="text-[2.6rem] leading-[1.04] font-semibold sm:text-6xl lg:text-[4rem]">{t("title")}</h1>
          <p className="mt-5 max-w-[34rem] text-lg leading-relaxed text-haze">{t("subtitle")}</p>
          <form className="mt-9" onSubmit={(e) => {
            e.preventDefault();
            const query = Object.fromEntries(Object.entries({ category, platform, country, followers }).filter(([, v]) => v));
            router.push({ pathname: "/explore", query });
          }}>
            <div className="text-xl leading-[2.1] text-haze sm:text-2xl sm:leading-[2]">
              {t.rich("sentence", {
                category: () => <Blank label={o("labels.category")} value={category} onChange={(v) => setCategory(v as Category | "")}><option value="">{t("anyCategory")}</option>{CATEGORIES.map((c) => <option key={c} value={c}>{o(`categories.${c}`)}</option>)}</Blank>,
                platform: () => <Blank label={o("labels.platform")} value={platform} onChange={setPlatform}><option value="">{t("anyPlatform")}</option>{PLATFORMS.map((p) => <option key={p} value={p}>{PLATFORM_NAMES[p]}</option>)}</Blank>,
                country: () => <Blank label={o("labels.country")} value={country} onChange={setCountry}><option value="">{t("anyCountry")}</option>{countries.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</Blank>,
                followers: () => <Blank label={o("labels.followers")} value={followers} onChange={setFollowers}><option value="">{t("anyFollowers")}</option>{FOLLOWER_RANGE_KEYS.map((r) => <option key={r} value={r}>{o(`followers.${r}`)}</option>)}</Blank>,
              })}
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button type="submit" size="lg"><Search className="size-5" aria-hidden />{t("explore")}</Button>
              {!signedIn && <ButtonLink href="/register" size="lg" variant="outline">{t("join")}</ButtonLink>}
            </div>
          </form>
        </div>
        {wall}
      </div>
    </section>
  );
}
