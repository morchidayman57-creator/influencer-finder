import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ButtonLink } from "@/components/ui/button";
import { pageMetadata } from "@/lib/metadata";

export async function generateMetadata({ params }: PageProps<"/[locale]/about">): Promise<Metadata> {
  return pageMetadata((await params).locale, "about", "/about");
}

export default async function AboutPage() {
  const t = await getTranslations("pages.about");
  return (
    <div className="shell py-16">
      <h1 className="max-w-3xl text-4xl font-semibold sm:text-5xl">{t("title")}</h1>
      <p className="mt-6 max-w-[62ch] text-xl leading-relaxed text-slate">{t("body")}</p>
      <h2 className="mt-14 text-2xl font-semibold">{t("rulesTitle")}</h2>
      <dl className="mt-6 grid gap-x-12 gap-y-8 md:grid-cols-2">
        {(t.raw("rules") as { title: string; body: string }[]).map((r) => <div key={r.title} className="border-t-2 border-iris pt-4"><dt className="text-lg font-semibold">{r.title}</dt><dd className="mt-1.5 max-w-[55ch] leading-relaxed text-slate">{r.body}</dd></div>)}
      </dl>
      <ButtonLink href="/contact" className="mt-12">{t("cta")}</ButtonLink>
    </div>
  );
}
