import { useTranslations } from "next-intl";
import { SelectField, TextArea, TextField } from "@/components/ui/form";
import { CURRENCIES } from "@/lib/constants";
import type { Option } from "@/lib/format";

type Terms = { description?: string; budget?: number; currency?: string; deliverables?: string; deadline?: string; additional_info?: string | null };

/** The part of a proposal that can be renegotiated. Used by the new proposal and the revision forms. */
export function TermsFields({ values = {}, currencies }: { values?: Terms; currencies?: Option[] }) {
  const t = useTranslations("collaboration.fields");
  return (
    <>
      <TextArea name="description" label={t("description")} hint={t("descriptionHint")} defaultValue={values.description} rows={5} maxLength={3000} required />
      <TextArea name="deliverables" label={t("deliverables")} hint={t("deliverablesHint")} defaultValue={values.deliverables} rows={3} maxLength={2000} required />
      <div className="grid gap-5 sm:grid-cols-3">
        <TextField name="budget" type="number" min={0} step="0.01" inputMode="decimal" label={t("budget")} defaultValue={values.budget} required />
        <SelectField name="currency" label={t("currency")} defaultValue={values.currency ?? "EUR"} options={currencies ?? CURRENCIES.map((c) => ({ value: c, label: c }))} />
        <TextField name="deadline" type="date" label={t("deadline")} defaultValue={values.deadline} required />
      </div>
      <TextArea name="additional_info" label={t("additional")} defaultValue={values.additional_info ?? ""} rows={3} maxLength={2000} optional />
    </>
  );
}
