import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/form";
import { requestPasswordReset } from "@/features/auth/actions";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/metadata";

export async function generateMetadata({ params }: PageProps<"/[locale]/forgot-password">): Promise<Metadata> {
  return pageMetadata((await params).locale, "forgotPassword");
}

export default async function ForgotPasswordPage() {
  const t = await getTranslations("auth");
  return (
    <>
      <h1 className="text-3xl font-semibold">{t("forgot.title")}</h1>
      <p className="mt-2 text-slate">{t("forgot.body")}</p>
      <ActionForm action={requestPasswordReset} success={t("forgot.sent")} className="mt-8 space-y-5">
        <TextField name="email" type="email" label={t("fields.email")} autoComplete="email" required />
        <SubmitButton size="lg" className="w-full">{t("forgot.submit")}</SubmitButton>
      </ActionForm>
      <Link href="/login" className="mt-6 font-semibold text-iris-dark hover:underline">{t("backToLogin")}</Link>
    </>
  );
}
