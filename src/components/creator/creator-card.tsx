import { BadgeCheck } from "lucide-react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/misc";
import { PlatformIcon } from "@/components/ui/platform-icon";
import { ReelArt } from "@/components/ui/reel-art";
import type { CreatorSummary } from "@/features/creators/queries";
import { Link } from "@/i18n/navigation";
import { PLATFORM_NAMES } from "@/lib/constants";
import { compactNumber, countryName, money } from "@/lib/format";
import { publicImage } from "@/lib/storage";
import { FavoriteButton } from "./favorite-button";

export function CreatorCard({ creator, saved = false, canSave }: { creator: CreatorSummary; saved?: boolean; canSave: boolean }) {
  const t = useTranslations("explore.card");
  const o = useTranslations("options");
  const locale = useLocale();
  const photo = publicImage("avatars", creator.avatar_path);
  return (
    <article className="group relative flex min-w-0 flex-col overflow-hidden rounded-frame border border-line bg-white shadow-soft transition-shadow hover:shadow-lift">
      <div className="relative aspect-[5/4] overflow-hidden bg-navy">
        {photo ? <Image src={photo} alt="" fill sizes="(min-width: 1024px) 20rem, (min-width: 640px) 50vw, 100vw" className="object-cover" />
          : <ReelArt category={creator.categories[0] ?? "lifestyle"} className="size-full" />}
        {creator.is_demo && <Badge tone="dark" className="absolute bottom-3 left-3">{t("demo")}</Badge>}
      </div>
      <div className="flex flex-1 flex-col p-4.5">
        <h3 className="truncate text-lg font-semibold">
          <Link href={`/creators/${creator.username}`} className="after:absolute after:inset-0 after:content-['']">{creator.display_name}</Link>
        </h3>
        <p className="truncate text-sm text-slate">{[countryName(locale, creator.country), ...creator.categories.slice(0, 2).map((c) => o(`categories.${c}`))].join(", ")}</p>
        <ul className="mt-3.5 flex flex-wrap gap-x-4 gap-y-1.5">
          {creator.socials.slice(0, 3).map((s) => (
            <li key={s.platform + s.handle} className="flex items-center gap-1.5 text-[0.95rem] font-semibold tabular-nums">
              <PlatformIcon platform={s.platform} className="size-4" /><span className="sr-only">{PLATFORM_NAMES[s.platform]}: </span>{compactNumber(locale, s.followers)}
              {s.verification_status === "verified" && <><BadgeCheck className="size-4 text-iris" aria-hidden /><span className="sr-only">({o("verification.verified")})</span></>}
            </li>
          ))}
        </ul>
        <p className="mt-auto pt-4 text-sm text-slate">
          {creator.price_min != null ? t.rich("from", { price: money(locale, creator.price_min, creator.currency), b: (c) => <strong className="text-base text-ink">{c}</strong> }) : t("priceOnRequest")}
        </p>
      </div>
      {canSave && <div className="absolute top-3 right-3"><FavoriteButton key={String(saved)} creatorId={creator.user_id} name={creator.display_name} initial={saved} /></div>}
    </article>
  );
}

export function CreatorCardSkeleton() {
  return (
    <div className="animate-pulse overflow-hidden rounded-frame border border-line bg-white">
      <div className="aspect-[5/4] bg-[#e4e8f1]" />
      <div className="space-y-3 p-4.5"><div className="h-5 w-2/3 rounded bg-[#e4e8f1]" /><div className="h-4 w-1/2 rounded bg-[#edf0f5]" /><div className="h-4 w-3/4 rounded bg-[#edf0f5]" /></div>
    </div>
  );
}
