import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ActionForm, SelectField, SubmitButton, TextArea, TextField } from "@/components/ui/form";
import { Card } from "@/components/ui/misc";
import { sendSupportRequest } from "@/features/support/actions";
import { getAccount } from "@/lib/auth";
import { SUPPORT_TOPICS } from "@/lib/constants";
import { pageMetadata } from "@/lib/metadata";

export async function generateMetadata({ params }: PageProps<"/[locale]/contact">): Promise<Metadata> {
  return pageMetadata((await params).locale, "contact", "/contact");
}

export default async function ContactPage({ searchParams }: PageProps<"/[locale]/contact">) {
  const [t, account, { topic }] = await Promise.all([getTranslations("pages.contact"), getAccount(), searchParams]);
  return (
    <div className="shell grid gap-10 py-16 lg:grid-cols-[1fr_1.2fr]">
      <div><h1 className="text-4xl font-semibold sm:text-5xl">{t("title")}</h1><p className="mt-4 max-w-[50ch] text-lg leading-relaxed text-slate">{t("body")}</p>
        <p className="mt-6 max-w-[50ch] leading-relaxed text-slate">{t("report")}</p></div>
      <Card>
        <ActionForm action={sendSupportRequest} success={t("sent")} resetOnSuccess className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField name="name" label={t("name")} defaultValue={account ? `${account.profile.first_name} ${account.profile.last_name}` : ""} autoComplete="name" required />
            <TextField name="email" type="email" label={t("email")} defaultValue={account?.email} autoComplete="email" required />
          </div>
          <SelectField name="topic" label={t("topic")} defaultValue={SUPPORT_TOPICS.find((s) => s === topic) ?? "general"} options={SUPPORT_TOPICS.map((s) => ({ value: s, label: t(`topics.${s}`) }))} />
          <TextArea name="message" label={t("message")} rows={7} maxLength={4000} required />
          <div className="absolute -left-[9999px]" aria-hidden><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
          <SubmitButton>{t("send")}</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
