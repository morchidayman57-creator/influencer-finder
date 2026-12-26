import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getPathname } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { SITE_URL } from "./env";

/** Title and description from the "meta" namespace, with hreflang links between the two languages. */
export async function pageMetadata(locale: string, key: string, path?: string): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: "meta" });
  const title = t(`${key}.title`);
  const description = t.has(`${key}.description`) ? t(`${key}.description`) : t("home.description");
  if (path === undefined) return { title, robots: { index: false } };
  const url = (l: string) => SITE_URL + getPathname({ href: path, locale: l as Locale });
  return {
    title, description,
    alternates: { canonical: url(locale), languages: { ...Object.fromEntries(routing.locales.map((l) => [l, url(l)])), "x-default": url("en") } },
    openGraph: { title, description, url: url(locale), siteName: "Influencer Finder", locale, type: "website" },
  };
}
