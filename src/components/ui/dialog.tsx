"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { createContext, useContext, useId, useRef, type ComponentProps, type ReactNode } from "react";
import type { FormAction } from "@/lib/action";
import { cn } from "@/lib/cn";
import { Button } from "./button";
import { ActionForm, SubmitButton } from "./form";

const Close = createContext<() => void>(() => {});
export const useCloseDialog = () => useContext(Close);

/** A native modal dialog: focus trapping, Escape and inert background come from the browser. */
export function Dialog({ trigger, title, description, children, triggerProps, wide }: {
  trigger: ReactNode; title: string; description?: string; children: ReactNode; wide?: boolean;
  triggerProps?: ComponentProps<typeof Button>;
}) {
  const t = useTranslations("common");
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const close = () => ref.current?.close();
  return (
    <>
      <Button {...triggerProps} onClick={() => ref.current?.showModal()}>{trigger}</Button>
      <dialog ref={ref} aria-labelledby={id} onClick={(e) => { if (e.target === ref.current) close(); }}
        className={cn("max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-card bg-white p-0 text-left text-ink shadow-lift backdrop:bg-navy/60", wide ? "max-w-2xl" : "max-w-lg")}>
        <div className="p-6 sm:p-7">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h2 id={id} className="text-xl font-semibold">{title}</h2>
              {description && <p className="mt-1.5 text-sm leading-relaxed text-slate">{description}</p>}
            </div>
            <button type="button" onClick={close} aria-label={t("close")} className="-mt-1 -mr-1 grid size-9 shrink-0 place-items-center rounded-control text-slate hover:bg-lilac"><X className="size-5" /></button>
          </div>
          <Close value={close}>{children}</Close>
        </div>
      </dialog>
    </>
  );
}

/** Asks before doing something that cannot be undone, then runs a server action. */
export function ConfirmAction({ action, fields, trigger, title, description, confirm, success, triggerProps, children, danger = true }: {
  action: FormAction; fields?: Record<string, string>; trigger: ReactNode; title: string; description?: string; confirm: string;
  success?: string; triggerProps?: ComponentProps<typeof Button>; children?: ReactNode; danger?: boolean;
}) {
  return (
    <Dialog trigger={trigger} title={title} description={description} triggerProps={{ variant: danger ? "danger-quiet" : "secondary", size: "sm", ...triggerProps }}>
      <ConfirmBody {...{ action, fields, confirm, success, danger }}>{children}</ConfirmBody>
    </Dialog>
  );
}

function ConfirmBody({ action, fields, confirm, success, danger, children }: { action: FormAction; fields?: Record<string, string>; confirm: string; success?: string; danger: boolean; children?: ReactNode }) {
  const t = useTranslations("common");
  const close = useCloseDialog();
  return (
    <ActionForm action={action} success={success} onSuccess={close} className="flex flex-col gap-4">
      {Object.entries(fields ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {children}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={close}>{t("cancel")}</Button>
        <SubmitButton variant={danger ? "danger" : "primary"}>{confirm}</SubmitButton>
      </div>
    </ActionForm>
  );
}
