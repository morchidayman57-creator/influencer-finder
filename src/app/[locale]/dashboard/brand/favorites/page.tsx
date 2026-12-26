import { Heart } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { CreatorCard } from "@/components/creator/creator-card";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, Notice, PageHeader } from "@/components/ui/misc";
import type { CreatorSummary } from "@/features/creators/queries";
import { Link } from "@/i18n/navigation";
import { requireType } from "@/lib/auth";
import type { Category } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";

export default async function FavoritesPage() {
  const account = await requireType("brand");
  const [t, db] = await Promise.all([getTranslations("brand.favorites"), createClient()]);
  const { data } = await db.from("favorites").select("creator_id, creator_profiles(*, creator_categories(categories(slug)), social_accounts(*))").order("created_at", { ascending: false }).limit(300);
  const creators = (data ?? []).flatMap(({ creator_profiles: c }): CreatorSummary[] => c?.username && c.display_name ? [{
    ...c, username: c.username, display_name: c.display_name, country: c.country ?? "",
    categories: c.creator_categories.flatMap((x) => x.categories ?? []).map((x) => x.slug as Category),
    socials: c.social_accounts.sort((a, b) => (b.followers ?? 0) - (a.followers ?? 0)),
  }] : []);
  const total = data?.length ?? 0;
  const max = account.limits.maxFavorites;
  return (
    <>
      <PageHeader title={t("title")} description={max === null ? t("count", { count: total }) : t("countOf", { count: total, max })} actions={<ButtonLink href="/explore">{t("find")}</ButtonLink>} />
      {max !== null && total >= max && <Notice className="mb-6">{t.rich("full", { link: (c) => <Link href="/pricing" className="font-semibold underline">{c}</Link> })}</Notice>}
      {total > creators.length && <Notice tone="warn" className="mb-6">{t("unavailable", { count: total - creators.length })}</Notice>}
      {creators.length ? <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">{creators.map((c) => <CreatorCard key={c.user_id} creator={c} saved canSave />)}</div>
        : <EmptyState icon={Heart} title={t("empty.title")} action={<ButtonLink href="/explore">{t("find")}</ButtonLink>}>{t("empty.body")}</EmptyState>}
    </>
  );
}
