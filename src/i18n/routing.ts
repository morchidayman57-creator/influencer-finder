import { defineRouting } from "next-intl/routing";

// English lives at "/", French at "/fr". The choice is kept in a cookie and, once signed in, on the account.
export const routing = defineRouting({
  locales: ["en", "fr"],
  defaultLocale: "en",
  localePrefix: "as-needed",
  localeCookie: { maxAge: 60 * 60 * 24 * 365 },
});

export type Locale = (typeof routing.locales)[number];
