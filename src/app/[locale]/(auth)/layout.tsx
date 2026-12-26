import { getTranslations } from "next-intl/server";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { Logo } from "@/components/ui/logo";
import { ReelArt } from "@/components/ui/reel-art";
import { Link } from "@/i18n/navigation";
import type { Category } from "@/lib/constants";

const STRIPS: Category[][] = [["food", "gaming", "travel"], ["beauty", "sports", "business"], ["comedy", "education", "fitness"]];

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("common");
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
      <div className="flex min-w-0 flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between"><Link href="/" aria-label="Influencer Finder"><Logo /></Link><LocaleSwitcher signedIn={false} /></div>
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">{children}</main>
      </div>
      <div className="on-dark stage relative hidden overflow-hidden lg:block" aria-hidden>
        <div className="absolute inset-0 grid -rotate-6 scale-125 grid-cols-3 gap-5 p-6 opacity-90">
          {STRIPS.map((strip, i) => (
            <div key={i} className={i === 1 ? "-mt-28 space-y-5" : "space-y-5"}>
              {strip.map((c) => <div key={c} className="aspect-[9/15] overflow-hidden rounded-frame"><ReelArt category={c} className="size-full" /></div>)}
            </div>
          ))}
        </div>
        <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-navy via-navy/85 to-transparent px-12 pt-40 pb-12"><p className="max-w-md font-display text-3xl font-semibold text-balance text-white">{t("slogan")}</p></div>
      </div>
    </div>
  );
}
