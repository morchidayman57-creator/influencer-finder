export type Option = { value: string; label: string };

const byLabel = (locale: string) => (a: Option, b: Option) => a.label.localeCompare(b.label, locale);

const displayName = (locale: string, type: "region" | "language" | "currency", code: string) => {
  try {
    return new Intl.DisplayNames([locale], { type }).of(code) ?? code;
  } catch {
    return code;
  }
};

const capitalise = (text: string, locale: string) => text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);

export const countryName = (locale: string, code: string | null | undefined) => (code ? displayName(locale, "region", code) : "");
export const languageName = (locale: string, code: string) => capitalise(displayName(locale, "language", code), locale);

export const countryOptions = (locale: string, codes: readonly string[]): Option[] =>
  codes.map((value) => ({ value, label: countryName(locale, value) })).sort(byLabel(locale));
export const languageOptions = (locale: string, codes: readonly string[]): Option[] =>
  codes.map((value) => ({ value, label: languageName(locale, value) }));
export const currencyOptions = (locale: string, codes: readonly string[]): Option[] =>
  codes.map((value) => ({ value, label: `${value}, ${displayName(locale, "currency", value)}` }));

export const compactNumber = (locale: string, value: number | null | undefined) =>
  value == null ? "–" : new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }).format(value);
export const plainNumber = (locale: string, value: number) => new Intl.NumberFormat(locale).format(value);
export const percent = (locale: string, value: number | null | undefined) =>
  value == null ? "–" : new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 2 }).format(value / 100);

export const money = (locale: string, value: number, currency: string) =>
  new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: Number.isInteger(value) ? 0 : 2 }).format(value);

/** A date without a time is a calendar day: always format it in UTC so that it never shifts. */
export const day = (locale: string, value: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(value));
export const dateTime = (locale: string, value: string, timeZone = "UTC") =>
  new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(value));
