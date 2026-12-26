"use client";

import { useTranslations } from "next-intl";
import { useCloseDialog } from "@/components/ui/dialog";
import { ActionForm, SubmitButton, TextArea, TextField } from "@/components/ui/form";
import { savePortfolioItem } from "@/features/creators/actions";

export function PortfolioForm() {
  const t = useTranslations("creator.profile");
  const c = useTranslations("common");
  const close = useCloseDialog();
  return (
    <ActionForm action={savePortfolioItem} success={t("portfolioSaved")} resetOnSuccess onSuccess={close} className="space-y-4">
      <TextField name="title" label={t("itemTitle")} maxLength={120} required />
      <TextArea name="description" label={t("itemDescription")} maxLength={500} rows={3} optional />
      <TextField name="url" type="url" label={t("itemUrl")} placeholder="https://" optional />
      <TextField name="image" type="file" accept="image/png,image/jpeg,image/webp" label={t("itemImage")} hint={c("imageHint")} className="[&_input]:py-2" optional />
      <SubmitButton>{t("portfolioAdd")}</SubmitButton>
    </ActionForm>
  );
}
