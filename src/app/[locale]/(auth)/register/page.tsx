import { Building2, Clapperboard } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ActionForm, Checkbox, SelectField, SubmitButton, TextField } from "@/components/ui/form";
import { PasswordField } from "@/components/ui/password-field";
import { register } from "@/features/auth/actions";
import { Link } from "@/i18n/navigation";
import { COUNTRIES } from "@/lib/constants";
import { countryOptions } from "@/lib/format";
import { pageMetadata } from "@/lib/metadata";

export async function generateMetadata({ params }: PageProps<"/[locale]/register">): Promise<Metadata> {
  return pageMetadata((await params).locale, "register", "/register");
}

export default async function RegisterPage({ params, searchParams }: PageProps<"/[locale]/register">) {
  const { locale } = await params;
  const { type, plan } = await searchParams;
  const t = await getTranslations("auth");
  const link = (href: string) => function A(c: React.ReactNode) { return <Link href={href} target="_blank" className="font-semibold text-iris-dark underline">{c}</Link>; };
  return (
    <>
      <h1 className="text-3xl font-semibold">{t("register.title")}</h1>
      <p className="mt-2 text-slate">{t.rich("register.hasAccount", { link: (c) => <Link href="/login" className="font-semibold text-iris-dark hover:underline">{c}</Link> })}</p>
      <ActionForm action={register} className="mt-8 space-y-5">
        {(plan === "pro" || plan === "business") && <input type="hidden" name="plan" value={plan} />}
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{t("fields.accountType")}</legend>
          <div className="grid grid-cols-2 gap-3">
            {([["brand", Building2], ["creator", Clapperboard]] as const).map(([value, Icon]) => (
              <label key={value} className="cursor-pointer rounded-card border border-field/60 bg-white p-4 transition-colors hover:border-iris has-checked:border-iris has-checked:bg-lilac has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-iris">
                <input type="radio" name="account_type" value={value} defaultChecked={type === "creator" ? value === "creator" : value === "brand"} className="sr-only" />
                <Icon className="size-6 text-iris" aria-hidden />
                <span className="mt-2.5 block font-semibold">{t(`register.${value}`)}</span>
                <span className="block text-sm text-slate">{t(`register.${value}Hint`)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField name="first_name" label={t("fields.firstName")} autoComplete="given-name" required />
          <TextField name="last_name" label={t("fields.lastName")} autoComplete="family-name" required />
        </div>
        <TextField name="email" type="email" label={t("fields.email")} autoComplete="email" required />
        <PasswordField name="password" label={t("fields.password")} autoComplete="new-password" rules personalFields={["first_name", "last_name", "email"]} required />
        <div className="absolute -left-[9999px]" aria-hidden><label>Leave this box empty<input name="leave_empty" tabIndex={-1} autoComplete="off" /></label></div>
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField name="country" label={t("fields.country")} placeholder={t("fields.choose")} options={countryOptions(locale, COUNTRIES)} autoComplete="country" required />
          <TextField name="date_of_birth" type="date" label={t("fields.dateOfBirth")} autoComplete="bday" required />
        </div>
        <p className="text-sm text-slate">{t("register.ageNote")}</p>
        <Checkbox name="terms">{t.rich("register.terms", { terms: link("/terms"), privacy: link("/privacy") })}</Checkbox>
        <SubmitButton size="lg" className="w-full">{t("register.submit")}</SubmitButton>
      </ActionForm>
    </>
  );
}
