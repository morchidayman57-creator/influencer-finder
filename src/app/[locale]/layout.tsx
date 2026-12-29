import "@fontsource-variable/funnel-display";
import "@fontsource-variable/hanken-grotesk";
import "../globals.css";
import type { Metadata, Viewport } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Toaster } from "sonner";
import { SERVER_ONLY_NAMESPACES } from "@/i18n/request";
import { routing } from "@/i18n/routing";
import { SITE_URL } from "@/lib/env";
import { pageMetadata } from "@/lib/metadata";

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  return {
    metadataBase: new URL(SITE_URL),
    ...(await pageMetadata(hasLocale(routing.locales, locale) ? locale : "en", "home", "/")),
    title: { default: "Influencer Finder", template: "%s | Influencer Finder" },
  };
}
/** The security policy gives each answer its own nonce, so no page can be prepared in advance. */
export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#101426" };

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const messages = Object.fromEntries(Object.entries(await getMessages()).filter(([name]) => !SERVER_ONLY_NAMESPACES.includes(name)));
  return (
    <html lang={locale}>
      <body>
        <NextIntlClientProvider messages={messages}>
          {children}
          <Toaster position="top-center" richColors closeButton />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
