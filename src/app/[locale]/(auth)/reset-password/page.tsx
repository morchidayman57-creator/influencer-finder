import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/form";
import { resetPassword } from "@/features/auth/actions";
import { pageMetadata } from "@/lib/metadata";

export async function generateMetadata({ params }: PageProps<"/[locale]/reset-password">): Promise<Metadata> {
  return pageMetadata((await params).locale, "resetPassword");
}

export default async function ResetPasswordPage() {
  const t = await getTranslations("auth");
  return (
    <>
      <h1 className="text-3xl font-semibold">{t("reset.title")}</h1>
      <ActionForm action={resetPassword} className="mt-8 space-y-5">
        <TextField name="password" type="password" label={t("fields.newPassword")} hint={t("fields.passwordHint")} autoComplete="new-password" required />
        <TextField name="confirm" type="password" label={t("fields.confirmPassword")} autoComplete="new-password" required />
        <SubmitButton size="lg" className="w-full">{t("reset.submit")}</SubmitButton>
      </ActionForm>
    </>
  );
}
