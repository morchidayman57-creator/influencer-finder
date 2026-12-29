import { Download } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { buttonClass } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/dialog";
import { ActionForm, SelectField, SubmitButton, TextField } from "@/components/ui/form";
import { Card, CardTitle, PageHeader } from "@/components/ui/misc";
import { PasswordField } from "@/components/ui/password-field";
import { changeEmail, changePassword, deleteOwnAccount, updateDetails } from "@/features/account/actions";
import type { Account } from "@/lib/auth";
import { COUNTRIES, CURRENCIES } from "@/lib/constants";
import { countryOptions, currencyOptions } from "@/lib/format";
import { BillingCard } from "./billing-card";
import { SecurityCard } from "./security-card";

export async function AccountSettings({ account, checkoutDone, protect }: { account: Account; checkoutDone: boolean; protect?: string }) {
  const [t, a, locale] = await Promise.all([getTranslations("account"), getTranslations("auth.fields"), getLocale()]);
  const p = account.profile;
  const zones = ["UTC", ...Intl.supportedValuesOf("timeZone").filter((z) => z !== "UTC")];
  return (
    <>
      <PageHeader title={t("title")} description={t("subtitle")} />
      <div className="max-w-3xl space-y-6">
        <Card>
          <CardTitle>{t("details.title")}</CardTitle>
          <p className="mb-5 text-sm text-slate">{t("details.private")}</p>
          <ActionForm action={updateDetails} success={t("saved")} className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField name="first_name" label={a("firstName")} defaultValue={p.first_name} autoComplete="given-name" required />
              <TextField name="last_name" label={a("lastName")} defaultValue={p.last_name} autoComplete="family-name" required />
              <SelectField name="country" label={a("country")} defaultValue={p.country} options={countryOptions(locale, COUNTRIES)} />
              <TextField name="phone" type="tel" label={t("details.phone")} hint={t("details.phoneHint")} defaultValue={p.phone ?? ""} autoComplete="tel" optional />
              <SelectField name="timezone" label={t("details.timezone")} defaultValue={p.timezone} options={zones.map((z) => ({ value: z, label: z.replaceAll("_", " ") }))} />
              <SelectField name="currency" label={t("details.currency")} defaultValue={p.currency} options={currencyOptions(locale, CURRENCIES)} />
            </div>
            <SubmitButton>{t("save")}</SubmitButton>
          </ActionForm>
        </Card>

        <SecurityCard account={account} reason={protect} />

        <BillingCard account={account} checkoutDone={checkoutDone} />

        <Card>
          <CardTitle>{t("email.title")}</CardTitle>
          <p className="mb-5 text-sm text-slate">{t.rich("email.current", { email: account.email, b: (c) => <strong className="break-all text-ink">{c}</strong> })}</p>
          <ActionForm action={changeEmail} success={t("email.sent")} resetOnSuccess className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField name="email" type="email" label={t("email.new")} autoComplete="email" required />
              <PasswordField name="current_password" label={t("currentPassword")} autoComplete="current-password" required />
            </div>
            <SubmitButton variant="secondary">{t("email.submit")}</SubmitButton>
          </ActionForm>
        </Card>

        <Card>
          <CardTitle>{t("password.title")}</CardTitle>
          <ActionForm action={changePassword} success={t("password.done")} resetOnSuccess className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <PasswordField name="current_password" label={t("currentPassword")} autoComplete="current-password" required />
              <PasswordField name="password" label={a("newPassword")} autoComplete="new-password" rules personal={[p.first_name, p.last_name, account.email]} required />
            </div>
            <SubmitButton variant="secondary">{t("password.submit")}</SubmitButton>
          </ActionForm>
        </Card>

        <Card>
          <CardTitle>{t("data.title")}</CardTitle>
          <div className="space-y-6">
            <div>
              <p className="mb-3 text-sm text-slate">{t("data.exportBody")}</p>
              <a download href="/api/account/export" className={buttonClass({ variant: "secondary" })}><Download className="size-4" aria-hidden />{t("data.export")}</a>
            </div>
            <div className="border-t border-line pt-5">
              <p className="mb-3 text-sm text-slate">{t("data.deleteBody")}</p>
              <ConfirmAction action={deleteOwnAccount} trigger={t("data.delete")} title={t("data.deleteTitle")} description={t("data.deleteWarning")} confirm={t("data.deleteConfirm")} triggerProps={{ size: "md" }}>
                <PasswordField name="current_password" label={t("currentPassword")} autoComplete="current-password" required />
              </ConfirmAction>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
