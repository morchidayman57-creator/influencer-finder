import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";

/** One file per namespace, in messages/<locale>/. */
export const NAMESPACES = ["meta", "common", "options", "errors", "home", "pages", "legal", "auth", "explore", "account", "creator", "brand", "messaging", "collaboration", "campaigns", "billing", "notifications", "admin"] as const;
/** Long copy that no client component reads, so it is never sent to the browser. */
export const SERVER_ONLY_NAMESPACES: readonly string[] = ["meta", "legal", "pages", "admin"];

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  const messages = Object.fromEntries(await Promise.all(
    NAMESPACES.map(async (name) => [name, (await import(`../../messages/${locale}/${name}.json`)).default]),
  ));
  return { locale, messages, timeZone: "UTC", now: new Date() };
});
