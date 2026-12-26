import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Button, ButtonLink } from "@/components/ui/button";
import { logout } from "@/features/auth/actions";
import { pageMetadata } from "@/lib/metadata";

export async function generateMetadata({ params }: PageProps<"/[locale]/account-suspended">): Promise<Metadata> {
  return pageMetadata((await params).locale, "suspended");
}

export default async function SuspendedPage() {
  const t = await getTranslations("auth.suspended");
  return (
    <>
      <h1 className="text-3xl font-semibold">{t("title")}</h1>
      <p className="mt-3 leading-relaxed text-slate">{t("body")}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href="/contact?topic=account">{t("contact")}</ButtonLink>
        <a download className="inline-flex h-11 items-center font-semibold text-iris-dark hover:underline" href="/api/account/export">{t("export")}</a>
        <form action={logout}><Button type="submit" variant="secondary">{t("logout")}</Button></form>
      </div>
    </>
  );
}
