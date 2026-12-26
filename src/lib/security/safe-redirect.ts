/** Accepts only a path on this site, so that ?next= cannot send people elsewhere. */
export function safePath(value: unknown, fallback: string): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.length > 500) return fallback;
  if (/[\\\u0000-\u001f]/.test(value)) return fallback;
  try {
    const url = new URL(value, "http://site.invalid");
    return url.origin === "http://site.invalid" && !value.startsWith("//") ? url.pathname + url.search : fallback;
  } catch {
    return fallback;
  }
}
