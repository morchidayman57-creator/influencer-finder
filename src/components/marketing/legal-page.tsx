import { getTranslations } from "next-intl/server";
import { Notice } from "@/components/ui/misc";

type Section = { id: string; title: string; body: string[] };

export async function LegalPage({ doc }: { doc: "privacy" | "terms" }) {
  const t = await getTranslations("legal");
  const sections = t.raw(`${doc}.sections`) as Section[];
  return (
    <div className="shell grid gap-12 py-16 lg:grid-cols-[15rem_1fr]">
      <nav aria-label={t("contents")} className="hidden lg:block"><ul className="sticky top-24 space-y-2.5 text-sm">{sections.map((s) => <li key={s.id}><a href={`#${s.id}`} className="text-slate hover:text-iris-dark">{s.title}</a></li>)}</ul></nav>
      <article className="max-w-[70ch]">
        <Notice tone="warn"><strong>{t("draftTitle")}</strong> {t("draftBody")}</Notice>
        <h1 className="mt-8 text-4xl font-semibold sm:text-5xl">{t(`${doc}.title`)}</h1>
        {sections.map((s) => <section key={s.id} id={s.id} className="mt-10 scroll-mt-24"><h2 className="text-xl font-semibold">{s.title}</h2>{s.body.map((p) => <p key={p} className="mt-3 leading-relaxed text-slate">{p}</p>)}</section>)}
      </article>
    </div>
  );
}
