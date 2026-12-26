import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/form";
import { Notice } from "@/components/ui/misc";
import { login } from "@/features/auth/actions";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/metadata";

export async function generateMetadata({ params }: PageProps<"/[locale]/login">): Promise<Metadata> {
  return pageMetadata((await params).locale, "login");
}

export default async function LoginPage({ searchParams }: PageProps<"/[locale]/login">) {
  const { next, error, deleted } = await searchParams;
  const t = await getTranslations("auth");
  return (
    <>
      <h1 className="text-3xl font-semibold">{t("login.title")}</h1>
      <p className="mt-2 text-slate">{t.rich("login.noAccount", { link: (c) => <Link href="/register" className="font-semibold text-iris-dark hover:underline">{c}</Link> })}</p>
      {error === "link" && <Notice tone="bad" className="mt-6">{t("login.linkError")}</Notice>}
      {deleted === "1" && <Notice tone="good" className="mt-6">{t("login.deleted")}</Notice>}
      <ActionForm action={login} className="mt-8 space-y-5">
        <input type="hidden" name="next" value={typeof next === "string" ? next : ""} />
        <TextField name="email" type="email" label={t("fields.email")} autoComplete="email" required />
        <TextField name="password" type="password" label={t("fields.password")} autoComplete="current-password" required
          hint={<Link href="/forgot-password" className="font-medium text-iris-dark hover:underline">{t("login.forgot")}</Link>} />
        <SubmitButton size="lg" className="w-full">{t("login.submit")}</SubmitButton>
      </ActionForm>
    </>
  );
}
