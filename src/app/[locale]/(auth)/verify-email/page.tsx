import { MailCheck } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/form";
import { resendVerification } from "@/features/auth/actions";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/metadata";

export async function generateMetadata({ params }: PageProps<"/[locale]/verify-email">): Promise<Metadata> {
  return pageMetadata((await params).locale, "verifyEmail");
}

export default async function VerifyEmailPage({ searchParams }: PageProps<"/[locale]/verify-email">) {
  const { email } = await searchParams;
  const address = typeof email === "string" ? email.slice(0, 254) : "";
  const t = await getTranslations("auth");
  return (
    <>
      <MailCheck className="size-10 text-iris" strokeWidth={1.75} aria-hidden />
      <h1 className="mt-5 text-3xl font-semibold">{t("verify.title")}</h1>
      <p className="mt-2 leading-relaxed text-slate">{address ? t.rich("verify.bodyTo", { email: address, b: (c) => <strong className="break-all text-ink">{c}</strong> }) : t("verify.body")}</p>
      <ActionForm action={resendVerification} success={t("verify.sent")} className="mt-8 space-y-4 border-t border-line pt-6">
        <TextField name="email" type="email" label={t("verify.resendLabel")} defaultValue={address} autoComplete="email" required />
        <SubmitButton variant="secondary">{t("verify.resend")}</SubmitButton>
      </ActionForm>
      <Link href="/login" className="mt-6 font-semibold text-iris-dark hover:underline">{t("backToLogin")}</Link>
    </>
  );
}
