"use client";

import { useTranslations } from "next-intl";
import { TermsFields } from "@/components/campaigns/terms-fields";
import { Button } from "@/components/ui/button";
import { ConfirmAction, Dialog, useCloseDialog } from "@/components/ui/dialog";
import { ActionForm, ChipGroup, SubmitButton, TextArea } from "@/components/ui/form";
import { respondToProposal, reviseProposal, submitReview } from "@/features/collaborations/actions";
import type { AccountType, CollaborationStatus } from "@/lib/constants";

type Request = { id: string; updated_at: string; status: CollaborationStatus; description: string; budget: number; currency: string; deliverables: string; deadline: string; additional_info: string | null };

/** Offers only the steps the database will accept from this person in this status. */
export function CollaborationActions({ request, role, canReview }: { request: Request; role: AccountType; canReview: boolean }) {
  const t = useTranslations("collaboration.actions");
  const { id, status } = request;
  const act = (action: string, options: { danger?: boolean; note?: "optional" | "required"; variant?: "primary" | "secondary" | "danger-quiet" }) => (
    <ConfirmAction action={respondToProposal} fields={{ id, action, seen: request.updated_at }} trigger={t(`${action}.button`)} title={t(`${action}.title`)} description={t(`${action}.body`)} confirm={t(`${action}.button`)} success={t(`${action}.done`)}
      danger={options.danger ?? false} triggerProps={{ variant: options.variant ?? "secondary", size: "md" }}>
      {options.note && <TextArea name="note" label={t("note")} optional={options.note === "optional"} maxLength={1000} rows={4} />}
    </ConfirmAction>
  );
  const open = status === "pending" || status === "negotiation";
  return (
    <div className="flex flex-wrap gap-2.5">
      {role === "creator" && status === "pending" && act("accept", { variant: "primary" })}
      {role === "creator" && status === "pending" && act("request_changes", { note: "required" })}
      {role === "creator" && open && act("reject", { danger: true, note: "optional", variant: "danger-quiet" })}
      {role === "brand" && open && <Dialog wide trigger={t("revise.button")} title={t("revise.title")} description={t("revise.body")} triggerProps={{ variant: status === "negotiation" ? "primary" : "secondary" }}><ReviseForm request={request} /></Dialog>}
      {role === "brand" && status === "accepted" && act("complete", { variant: "primary" })}
      {role === "brand" && open && act("cancel", { danger: true, note: "optional", variant: "danger-quiet" })}
      {canReview && <Dialog trigger={t("review.button")} title={t("review.title")} description={t(`review.${role}`)}><ReviewForm id={id} /></Dialog>}
    </div>
  );
}

function ReviseForm({ request }: { request: Request }) {
  const t = useTranslations("collaboration.actions");
  const c = useTranslations("common");
  const close = useCloseDialog();
  return (
    <ActionForm action={reviseProposal} success={t("revise.done")} onSuccess={close} className="space-y-5">
      <input type="hidden" name="id" value={request.id} />
      <TermsFields values={request} />
      <TextArea name="note" label={t("note")} optional maxLength={1000} rows={2} />
      <div className="flex justify-end gap-2"><Button variant="secondary" onClick={close}>{c("cancel")}</Button><SubmitButton>{t("revise.submit")}</SubmitButton></div>
    </ActionForm>
  );
}

function ReviewForm({ id }: { id: string }) {
  const t = useTranslations("collaboration.actions.review");
  const close = useCloseDialog();
  return (
    <ActionForm action={submitReview} success={t("done")} onSuccess={close} className="space-y-5">
      <input type="hidden" name="request_id" value={id} />
      <ChipGroup type="radio" name="rating" label={t("rating")} options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: t("stars", { count: n }) }))} />
      <TextArea name="comment" label={t("comment")} optional maxLength={1000} />
      <SubmitButton>{t("submit")}</SubmitButton>
    </ActionForm>
  );
}
