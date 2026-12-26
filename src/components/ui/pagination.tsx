import { ChevronLeft, ChevronRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ButtonLink } from "./button";

export async function Pagination({ page, pages, pathname, query }: { page: number; pages: number; pathname: string; query: Record<string, string> }) {
  if (pages <= 1) return null;
  const t = await getTranslations("common");
  const to = (n: number) => ({ pathname, query: { ...query, page: String(n) } });
  return (
    <nav aria-label={t("pagination")} className="mt-10 flex items-center justify-center gap-4">
      {page > 1 && <ButtonLink href={to(page - 1)} variant="secondary" size="sm" rel="prev"><ChevronLeft className="size-4" aria-hidden />{t("previous")}</ButtonLink>}
      <span className="text-sm text-slate tabular-nums">{t("pageOf", { page, pages })}</span>
      {page < pages && <ButtonLink href={to(page + 1)} variant="secondary" size="sm" rel="next">{t("next")}<ChevronRight className="size-4" aria-hidden /></ButtonLink>}
    </nav>
  );
}
