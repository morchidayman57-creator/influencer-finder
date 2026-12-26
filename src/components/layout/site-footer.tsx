import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/ui/logo";
import { Link } from "@/i18n/navigation";

export async function SiteFooter() {
  const t = await getTranslations("common");
  const groups = [
    { title: t("footer.product"), links: [["/explore", t("nav.explore")], ["/how-it-works", t("nav.how")], ["/pricing", t("nav.pricing")]] },
    { title: t("footer.company"), links: [["/about", t("footer.about")], ["/contact", t("footer.contact")]] },
    { title: t("footer.legal"), links: [["/privacy", t("footer.privacy")], ["/privacy#cookies", t("footer.cookies")], ["/terms", t("footer.terms")]] },
  ] as const;
  return (
    <footer className="on-dark bg-navy text-haze">
      <div className="shell grid gap-10 py-14 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div>
          <Logo dark />
          <p className="mt-4 max-w-xs leading-relaxed">{t("slogan")}</p>
        </div>
        {groups.map((g) => (
          <nav key={g.title} aria-label={g.title}>
            <h2 className="font-sans text-sm font-semibold tracking-normal text-white">{g.title}</h2>
            <ul className="mt-3 space-y-2.5">
              {g.links.map(([href, label]) => <li key={href}><Link href={href} className="hover:text-white">{label}</Link></li>)}
            </ul>
          </nav>
        ))}
      </div>
      <div className="shell pb-8 text-sm"><p className="border-t border-white/10 pt-6">© {new Date().getFullYear()} Influencer Finder. {t("footer.trademarks")}</p></div>
    </footer>
  );
}
