import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm, SubmitButton } from "@/components/ui/form";
import { PasswordField } from "@/components/ui/password-field";
import { resetPassword } from "@/features/auth/actions";
import { redirect } from "@/i18n/navigation";
import { getLogin } from "@/lib/auth";
import { pageMetadata } from "@/lib/metadata";

export async function generateMetadata({ params }: PageProps<"/[locale]/reset-password">): Promise<Metadata> {
  return pageMetadata((await params).locale, "resetPassword");
}

export default async function ResetPasswordPage() {
  const login = await getLogin();
  if (login?.pending) return redirect({ href: "/two-factor?next=/reset-password", locale: await getLocale() });
  const t = await getTranslations("auth");
  return (
    <>
      <h1 className="text-3xl font-semibold">{t("reset.title")}</h1>
      <ActionForm action={resetPassword} className="mt-8 space-y-5">
        <PasswordField name="password" label={t("fields.newPassword")} autoComplete="new-password" rules personal={login?.user.email ? [login.user.email] : []} required />
        <PasswordField name="confirm" label={t("fields.confirmPassword")} autoComplete="new-password" required />
        <SubmitButton size="lg" className="w-full">{t("reset.submit")}</SubmitButton>
      </ActionForm>
    </>
  );
}
