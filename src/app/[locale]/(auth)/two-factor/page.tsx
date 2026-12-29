import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/form";
import { logout, signInWithRecoveryCode, verifySecondStep } from "@/features/auth/actions";
import { Link, redirect } from "@/i18n/navigation";
import { getLogin } from "@/lib/auth";
import { pageMetadata } from "@/lib/metadata";
import { safePath } from "@/lib/security/safe-redirect";

export async function generateMetadata({ params }: PageProps<"/[locale]/two-factor">): Promise<Metadata> {
  return pageMetadata((await params).locale, "twoFactor");
}

/** Second step of signing in, for accounts protected by an authenticator app. */
export default async function TwoFactorPage({ searchParams }: PageProps<"/[locale]/two-factor">) {
  const query = await searchParams;
  const next = safePath(query.next, "/dashboard");
  const login = await getLogin();
  if (!login) return redirect({ href: "/login", locale: await getLocale() });
  if (!login.pending) return redirect({ href: next, locale: await getLocale() });
  const t = await getTranslations("auth.twoFactor");
  const recovery = query.recovery === "1";
  const link = "font-semibold text-iris-dark hover:underline";
  return (
    <>
      <h1 className="text-3xl font-semibold">{t(recovery ? "recoveryTitle" : "title")}</h1>
      <p className="mt-2 leading-relaxed text-slate">{t(recovery ? "recoveryBody" : "body")}</p>
      {recovery ? (
        <ActionForm key="recovery" action={signInWithRecoveryCode} className="mt-8 space-y-5">
          <TextField name="recovery" label={t("recoveryCode")} placeholder="XXXX-XXXX-XXXX-XXXX" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={60} required />
          <SubmitButton size="lg" className="w-full">{t("recoverySubmit")}</SubmitButton>
        </ActionForm>
      ) : (
        <ActionForm key="code" action={verifySecondStep} className="mt-8 space-y-5">
          <input type="hidden" name="next" value={next} />
          <TextField name="code" label={t("code")} inputMode="numeric" autoComplete="one-time-code" maxLength={9} autoFocus required />
          <SubmitButton size="lg" className="w-full">{t("submit")}</SubmitButton>
        </ActionForm>
      )}
      <div className="mt-6 flex flex-wrap justify-between gap-3">
        <Link href={{ pathname: "/two-factor", query: recovery ? { next } : { next, recovery: "1" } }} className={link}>{t(recovery ? "useApp" : "lost")}</Link>
        <form action={logout}><button type="submit" className={link}>{t("cancel")}</button></form>
      </div>
    </>
  );
}
