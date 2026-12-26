import { ExternalLink, MessageSquare, Send, Star } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Image from "next/image";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { FavoriteButton } from "@/components/creator/favorite-button";
import { ReportDialog } from "@/components/creator/report-dialog";
import { VerificationBadge } from "@/components/creator/verification-badge";
import { ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { ActionForm, SubmitButton, TextArea } from "@/components/ui/form";
import { Badge, Notice } from "@/components/ui/misc";
import { PlatformIcon } from "@/components/ui/platform-icon";
import { ReelArt } from "@/components/ui/reel-art";
import { getCreator, getSavedIds } from "@/features/creators/queries";
import { startConversation } from "@/features/messaging/actions";
import { getAccount } from "@/lib/auth";
import { PLATFORM_NAMES } from "@/lib/constants";
import { compactNumber, countryName, day, languageName, money, percent } from "@/lib/format";
import { pageMetadata } from "@/lib/metadata";
import { hashedVisitor } from "@/lib/security/rate-limit";
import { publicImage } from "@/lib/storage";
import { createAdminClient } from "@/lib/supabase/admin";

type Props = PageProps<"/[locale]/creators/[username]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, username } = await params;
  const creator = await getCreator(username);
  if (!creator?.is_visible) return { robots: { index: false } };
  const photo = publicImage("avatars", creator.avatar_path);
  return {
    ...(await pageMetadata(locale, "home", `/creators/${username}`)),
    title: creator.display_name!, description: creator.bio?.slice(0, 160),
    openGraph: { title: creator.display_name!, description: creator.bio?.slice(0, 160), images: photo ? [photo] : undefined },
    robots: creator.is_demo ? { index: false } : undefined,
  };
}

export default async function CreatorPage({ params }: Props) {
  const { locale, username } = await params;
  const [t, o, creator, account, saved] = await Promise.all([getTranslations("explore.profile"), getTranslations("options"), getCreator(username), getAccount(), getSavedIds()]);
  if (!creator) notFound();
  const own = account?.id === creator.user_id;

  if (!own && creator.is_visible) {
    const visitor = await hashedVisitor(new Date().toISOString().slice(0, 10));
    after(async () => { await createAdminClient()?.rpc("record_profile_view", { p_creator: creator.user_id, p_visitor: visitor }); });
  }

  const name = creator.display_name ?? creator.username ?? "";
  const photo = publicImage("avatars", creator.avatar_path);
  const isBrand = account?.profile.account_type === "brand";
  const login = (next: string) => ({ pathname: "/login", query: { next } });
  const proposePath = `/dashboard/brand/collaborations/new?creator=${creator.username}`;
  const rating = creator.reviews.length ? creator.reviews.reduce((sum, r) => sum + r.rating, 0) / creator.reviews.length : null;
  const price = creator.price_min == null ? null
    : creator.price_max != null && creator.price_max !== creator.price_min
      ? `${money(locale, creator.price_min, creator.currency)} – ${money(locale, creator.price_max, creator.currency)}`
      : t("fromPrice", { price: money(locale, creator.price_min, creator.currency) });

  return (
    <article>
      <div className="on-dark stage text-white">
        <div className="shell grid items-end gap-x-10 gap-y-6 pt-10 sm:grid-cols-[13rem_1fr] sm:pt-14">
          <div className="relative aspect-[4/5] w-32 sm:-mb-16 overflow-hidden rounded-frame border-4 border-white bg-navy shadow-lift sm:w-52">
            {photo ? <Image src={photo} alt={t("photoOf", { name })} fill priority sizes="13rem" className="object-cover" /> : <ReelArt category={creator.categories[0] ?? "lifestyle"} className="size-full" />}
          </div>
          <div className="min-w-0 pb-8">
            {creator.is_demo && <Badge className="mb-3 bg-white/15 text-white">{t("demoBadge")}</Badge>}
            <h1 className="text-4xl font-semibold break-words sm:text-5xl">{name}</h1>
            <p className="mt-2 text-lg text-haze">@{creator.username}, {countryName(locale, creator.country)}</p>
            {rating !== null && <p className="mt-3 flex items-center gap-1.5 font-semibold"><Star className="size-5 fill-[#ffc24b] text-[#ffc24b]" aria-hidden />{t("rating", { rating: rating.toFixed(1), count: creator.reviews.length })}</p>}
          </div>
        </div>
      </div>

      <div className="shell grid items-start gap-10 pt-10 pb-20 sm:pt-24 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-12">
          {own && !creator.is_visible && <Notice tone="warn">{creator.moderation_status === "hidden" ? t("hiddenByStaff") : t("notPublished")}</Notice>}
          <section>
            <h2 className="sr-only">{t("about")}</h2>
            <p className="max-w-[68ch] text-lg leading-relaxed whitespace-pre-line">{creator.bio}</p>
            <ul className="mt-6 flex flex-wrap gap-2">
              {creator.categories.map((c) => <li key={c}><Badge tone="brand" className="px-3.5 py-1 text-sm">{o(`categories.${c}`)}</Badge></li>)}
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold">{t("accounts")}</h2>
            <p className="mt-1.5 max-w-[65ch] text-slate">{t("accountsHint")}</p>
            <ul className="mt-5 space-y-3">
              {creator.social_accounts.map((s) => (
                <li key={s.id} className="rounded-card border border-line bg-white p-5 shadow-soft">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <PlatformIcon platform={s.platform} className="size-6" />
                    <a href={s.url} target="_blank" rel="noopener noreferrer nofollow ugc" className="flex min-w-0 items-center gap-1.5 text-lg font-semibold hover:underline"><span className="sr-only">{PLATFORM_NAMES[s.platform]}: </span><span className="truncate">@{s.handle}</span><ExternalLink className="size-4 shrink-0 text-slate" aria-hidden /></a>
                    <VerificationBadge status={s.verification_status} />
                  </div>
                  <dl className="mt-4 grid grid-cols-3 gap-4">
                    {([["followers", compactNumber(locale, s.followers)], ["views", compactNumber(locale, s.avg_views)], ["engagement", percent(locale, s.engagement_rate)]] as const).map(([key, value]) => (
                      <div key={key}><dt className="text-sm text-slate">{t(`stats.${key}`)}</dt><dd className="font-display text-2xl font-semibold tabular-nums">{value}</dd></div>
                    ))}
                  </dl>
                  {(s.last_synced_at || s.stats_updated_at) && (
                    <p className="mt-3 text-sm text-slate">{s.last_synced_at ? t("synced", { date: day(locale, s.last_synced_at) }) : t("declared", { date: day(locale, s.stats_updated_at!) })}</p>
                  )}
                </li>
              ))}
            </ul>
          </section>

          {creator.portfolio_items.length > 0 && (
            <section>
              <h2 className="text-2xl font-semibold">{t("portfolio")}</h2>
              <ul className="mt-5 grid gap-5 sm:grid-cols-2">
                {creator.portfolio_items.map((item) => {
                  const image = publicImage("portfolio", item.image_path);
                  return (
                    <li key={item.id} className="overflow-hidden rounded-card border border-line bg-white shadow-soft">
                      {image && <div className="relative aspect-video"><Image src={image} alt="" fill sizes="(min-width: 640px) 26rem, 100vw" className="object-cover" /></div>}
                      <div className="p-5">
                        <h3 className="font-semibold">{item.title}</h3>
                        {item.description && <p className="mt-1 text-sm leading-relaxed text-slate">{item.description}</p>}
                        {item.url && <a href={item.url} target="_blank" rel="noopener noreferrer nofollow ugc" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-iris-dark hover:underline">{t("viewWork")}<ExternalLink className="size-3.5" aria-hidden /></a>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {creator.reviews.length > 0 && (
            <section>
              <h2 className="text-2xl font-semibold">{t("reviews")}</h2>
              <ul className="mt-5 divide-y divide-line border-y border-line">
                {creator.reviews.map((r) => (
                  <li key={r.id} className="py-5">
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1"><strong>{r.company_name}</strong>
                      <span className="flex" role="img" aria-label={t("stars", { count: r.rating })}>{[1, 2, 3, 4, 5].map((n) => <Star key={n} aria-hidden className={n <= r.rating ? "size-4 fill-[#f5a800] text-[#f5a800]" : "size-4 text-line"} />)}</span>
                      <span className="text-sm text-slate">{day(locale, r.created_at)}</span></p>
                    {r.comment && <p className="mt-2 max-w-[65ch] leading-relaxed text-slate">{r.comment}</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="space-y-5 rounded-card border border-line bg-white p-6 shadow-soft lg:sticky lg:top-24">
          <div>
            <h2 className="font-sans text-sm font-normal tracking-normal text-slate">{t("price")}</h2>
            <p className="font-display text-2xl font-semibold">{price ?? t("priceOnRequest")}</p>
            {price && <p className="mt-1 text-sm text-slate">{t("priceHint")}</p>}
          </div>
          {own ? <ButtonLink href="/dashboard/creator/profile" className="w-full">{t("edit")}</ButtonLink>
            : account && !isBrand ? <p className="text-sm text-slate">{t("brandsOnly")}</p>
            : creator.contact_preference === "closed" ? <p className="rounded-control bg-mist p-3 text-sm text-slate">{t("closed")}</p>
            : (
              <div className="space-y-2.5">
                <ButtonLink href={account ? proposePath : login(proposePath)} className="w-full"><Send className="size-4" aria-hidden />{t("propose")}</ButtonLink>
                {creator.contact_preference === "messages_and_proposals" && (account ? (
                  <Dialog title={t("contactTitle", { name })} description={t("contactHint")} triggerProps={{ variant: "secondary", className: "w-full" }} trigger={<><MessageSquare className="size-4" aria-hidden />{t("contact")}</>}>
                    <ActionForm action={startConversation} className="space-y-4">
                      <input type="hidden" name="creator" value={creator.user_id} />
                      <TextArea name="body" label={t("message")} rows={6} maxLength={4000} required />
                      <SubmitButton className="w-full">{t("sendMessage")}</SubmitButton>
                    </ActionForm>
                  </Dialog>
                ) : <ButtonLink href={login(`/creators/${creator.username}`)} variant="secondary" className="w-full"><MessageSquare className="size-4" aria-hidden />{t("contact")}</ButtonLink>)}
              </div>
            )}
          {saved && <FavoriteButton full creatorId={creator.user_id} name={name} initial={saved.has(creator.user_id)} />}
          <dl className="space-y-3 border-t border-line pt-5 text-sm">
            <div><dt className="text-slate">{t("languages")}</dt><dd className="font-medium">{creator.languages.map((l) => languageName(locale, l)).join(", ") || "–"}</dd></div>
            <div><dt className="text-slate">{t("memberSince")}</dt><dd className="font-medium">{day(locale, creator.created_at)}</dd></div>
          </dl>
          {account && !own && <ReportDialog type="creator_profile" target={creator.user_id} triggerProps={{ className: "w-full" }} />}
        </aside>
      </div>
    </article>
  );
}
