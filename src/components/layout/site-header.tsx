import { getTranslations } from "next-intl/server";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { Link } from "@/i18n/navigation";
import { getAccount } from "@/lib/auth";
import { LocaleSwitcher } from "./locale-switcher";
import { MobileMenu, NavLink } from "./nav";

export async function SiteHeader() {
  const [t, account] = await Promise.all([getTranslations("common"), getAccount()]);
  const links = [
    { href: "/", label: t("nav.home") },
    { href: "/explore", label: t("nav.explore") },
    { href: "/how-it-works", label: t("nav.how") },
    { href: "/pricing", label: t("nav.pricing") },
  ];
  const actions = account ? (
    <ButtonLink href={`/dashboard/${account.profile.account_type}`} size="sm" variant="light">{t("nav.dashboard")}</ButtonLink>
  ) : (
    <>
      <ButtonLink href="/login" size="sm" variant="outline" className="border-transparent">{t("nav.login")}</ButtonLink>
      <ButtonLink href="/register" size="sm" variant="light">{t("nav.signup")}</ButtonLink>
    </>
  );
  return (
    <header className="on-dark sticky top-0 z-40 bg-navy text-white">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-2 focus:rounded-control focus:bg-white focus:px-4 focus:py-2 focus:text-navy">{t("skip")}</a>
      <div className="shell flex h-16 items-center gap-6">
        <Link href="/" aria-label="Influencer Finder"><Logo dark /></Link>
        <nav aria-label={t("nav.main")} className="ml-4 hidden gap-1 lg:flex">
          {links.map((l) => <NavLink key={l.href} {...l} />)}
        </nav>
        <div className="ml-auto hidden items-center gap-2 lg:flex"><LocaleSwitcher dark signedIn={Boolean(account)} />{actions}</div>
        <div className="ml-auto lg:hidden">
          <MobileMenu>
            <nav aria-label={t("nav.main")} className="flex flex-col">{links.map((l) => <NavLink key={l.href} {...l} block />)}</nav>
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/15 pt-4">{actions}<LocaleSwitcher dark signedIn={Boolean(account)} /></div>
          </MobileMenu>
        </div>
      </div>
    </header>
  );
}
