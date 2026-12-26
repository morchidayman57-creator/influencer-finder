import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ButtonLink } from "@/components/ui/button";
import { ReelArt } from "@/components/ui/reel-art";
import type { Category } from "@/lib/constants";
import { pageMetadata } from "@/lib/metadata";

export async function generateMetadata({ params }: PageProps<"/[locale]/how-it-works">): Promise<Metadata> {
  return pageMetadata((await params).locale, "how", "/how-it-works");
}

const ART: Record<"brands" | "creators", Category[]> = { brands: ["business", "technology", "fashion"], creators: ["travel", "food", "comedy"] };

export default async function HowPage() {
  const t = await getTranslations("pages.how");
  return (
    <div className="shell py-16">
      <h1 className="max-w-3xl text-4xl font-semibold sm:text-5xl">{t("title")}</h1>
      <p className="mt-4 max-w-[60ch] text-lg leading-relaxed text-slate">{t("body")}</p>
      {(["brands", "creators"] as const).map((who) => (
        <section key={who} className="mt-16 grid gap-10 border-t border-line pt-12 lg:grid-cols-[22rem_1fr]">
          <div>
            <h2 className="text-3xl font-semibold">{t(`${who}.title`)}</h2>
            <div className="mt-6 flex gap-3" aria-hidden>{ART[who].map((c) => <div key={c} className="aspect-[9/14] w-24 overflow-hidden rounded-card"><ReelArt category={c} className="size-full" /></div>)}</div>
            <ButtonLink href={{ pathname: "/register", query: { type: who === "brands" ? "brand" : "creator" } }} className="mt-7">{t(`${who}.cta`)}</ButtonLink>
          </div>
          <ol className="space-y-8">
            {(t.raw(`${who}.steps`) as { title: string; body: string }[]).map((s, i) => (
              <li key={s.title} className="grid grid-cols-[3rem_1fr]"><span className="font-display text-3xl font-semibold text-iris" aria-hidden>{i + 1}</span><div><h3 className="text-xl font-semibold">{s.title}</h3><p className="mt-1.5 max-w-[62ch] leading-relaxed text-slate">{s.body}</p></div></li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
