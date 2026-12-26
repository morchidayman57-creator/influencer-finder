"use client";

import { Flag } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import type { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/dialog";
import { SelectField, TextArea } from "@/components/ui/form";
import { submitReport } from "@/features/moderation/actions";
import { REPORT_REASONS } from "@/lib/constants";

export function ReportDialog({ type, target, triggerProps, iconOnly }: { type: "creator_profile" | "brand_profile" | "message" | "review"; target: string; triggerProps?: ComponentProps<typeof Button>; iconOnly?: boolean }) {
  const t = useTranslations("common.report");
  return (
    <ConfirmAction action={submitReport} fields={{ type, target }} title={t(`title.${type}`)} description={t("body")} confirm={t("send")} success={t("sent")}
      triggerProps={{ variant: "ghost", "aria-label": iconOnly ? t(`title.${type}`) : undefined, ...triggerProps }}
      trigger={<><Flag className="size-4" aria-hidden />{!iconOnly && t("trigger")}</>}>
      <SelectField name="reason" label={t("reason")} placeholder={t("choose")} options={REPORT_REASONS.map((r) => ({ value: r, label: t(`reasons.${r}`) }))} />
      <TextArea name="details" label={t("details")} optional maxLength={2000} />
    </ConfirmAction>
  );
}
