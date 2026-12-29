"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { createContext, startTransition, useActionState, useContext, useEffect, useId, useRef, type ComponentProps, type ReactNode } from "react";
import { toast } from "sonner";
import type { ActionState, FormAction } from "@/lib/action";
import { cn } from "@/lib/cn";
import type { Option } from "@/lib/format";
import { Button } from "./button";

const FormContext = createContext<{ state: ActionState; pending: boolean }>({ state: { ok: false }, pending: false });

/**
 * A form bound to a server action. It shows field errors, a summary and a toast.
 * Submitting through onSubmit keeps what people typed when the action fails (React resets action forms).
 */
export function ActionForm({ action, success, resetOnSuccess, onSuccess, className, children, ...props }:
  Omit<ComponentProps<"form">, "action"> & { action: FormAction; success?: string; resetOnSuccess?: boolean; onSuccess?: () => void }) {
  const t = useTranslations("errors");
  const [state, dispatch, pending] = useActionState(action, { ok: false });
  const ref = useRef<HTMLFormElement>(null);
  const done = useRef(onSuccess);
  useEffect(() => { done.current = onSuccess; });

  useEffect(() => {
    if (!state.at) return;
    if (state.ok) {
      if (success) toast.success(success);
      if (resetOnSuccess) ref.current?.reset();
      done.current?.();
    } else {
      const invalid = ref.current?.querySelector<HTMLElement>("[aria-invalid=true]");
      invalid?.focus();
    }
  }, [state, success, resetOnSuccess]);

  return (
    <FormContext value={{ state, pending }}>
      <form ref={ref} noValidate className={className} action={dispatch} {...props}
        onSubmit={(event) => {
          event.preventDefault();
          const submitter = (event.nativeEvent as SubmitEvent).submitter;
          const data = new FormData(event.currentTarget, submitter);
          startTransition(() => dispatch(data));
        }}>
        {children}
        {!state.ok && state.error && (
          <p role="alert" className="mt-4 rounded-control bg-bad-soft px-4 py-3 text-sm font-medium text-bad">{t(state.error)}</p>
        )}
      </form>
    </FormContext>
  );
}

export function SubmitButton({ children, ...props }: ComponentProps<typeof Button>) {
  const { pending } = useContext(FormContext);
  return <Button type="submit" pending={pending} {...props}>{children}</Button>;
}

export type FieldProps = { name: string; label: string; hint?: ReactNode; className?: string; optional?: boolean };

export const control = "w-full rounded-control border border-field/70 bg-white px-3.5 text-[0.95rem] text-ink transition-colors placeholder:text-field hover:border-field aria-invalid:border-bad focus-visible:border-iris focus-visible:outline-offset-0";

export function useField(name: string) {
  const id = useId();
  const { state } = useContext(FormContext);
  const error = state.fieldErrors?.[name.replace("[]", "")];
  return { id, error, aria: { id, "aria-invalid": error ? true : undefined, "aria-describedby": `${id}-hint` } as const };
}

export function Shell({ id, label, hint, error, className, optional, children }: Omit<FieldProps, "name"> & { id: string; error?: string; children: ReactNode }) {
  const t = useTranslations();
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-semibold">
        {label} {optional && <span className="font-normal text-slate">({t("common.optional")})</span>}
      </label>
      {children}
      <div id={`${id}-hint`} className="text-sm text-slate empty:hidden">
        {error ? <span className="font-medium text-bad">{t(`errors.${error}`)}</span> : hint}
      </div>
    </div>
  );
}

export function TextField({ name, label, hint, className, optional, ...props }: FieldProps & ComponentProps<"input">) {
  const { id, error, aria } = useField(name);
  return (
    <Shell {...{ id, label, hint, error, className, optional }}>
      <input name={name} className={cn(control, "h-11")} {...props} {...aria} />
    </Shell>
  );
}

export function TextArea({ name, label, hint, className, optional, ...props }: FieldProps & ComponentProps<"textarea">) {
  const { id, error, aria } = useField(name);
  return (
    <Shell {...{ id, label, hint, error, className, optional }}>
      <textarea name={name} rows={4} className={cn(control, "py-2.5 leading-relaxed")} {...props} {...aria} />
    </Shell>
  );
}

export function SelectField({ name, label, hint, className, optional, options, placeholder, ...props }:
  FieldProps & ComponentProps<"select"> & { options: Option[]; placeholder?: string }) {
  const { id, error, aria } = useField(name);
  return (
    <Shell {...{ id, label, hint, error, className, optional }}>
      <div className="relative">
        <select name={name} className={cn(control, "h-11 appearance-none truncate pr-10")} {...props} {...aria}>
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-slate" aria-hidden />
      </div>
    </Shell>
  );
}

/** A group of toggles. The name should end in "[]" so that the server reads a list. */
export function ChipGroup({ name, label, hint, options, defaultValue = [], type = "checkbox", className, scroll }:
  Omit<FieldProps, "optional"> & { options: { value: string; label: ReactNode }[]; defaultValue?: string[]; type?: "checkbox" | "radio"; scroll?: boolean }) {
  const { id, error } = useField(name);
  const t = useTranslations("errors");
  return (
    <fieldset className={cn("min-w-0", className)} aria-describedby={`${id}-hint`}>
      <legend className="mb-2 text-sm font-semibold">{label}</legend>
      <div className={cn("flex flex-wrap gap-2", scroll && "max-h-44 overflow-y-auto p-1")}>
        {options.map((o) => (
          <label key={o.value} className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-field/60 bg-white px-3.5 py-1.5 text-sm font-medium transition-colors hover:border-iris has-checked:border-iris has-checked:bg-lilac has-checked:text-iris-dark has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-iris">
            <input type={type} name={name} value={o.value} defaultChecked={defaultValue.includes(o.value)} className="sr-only" />
            {o.label}
          </label>
        ))}
      </div>
      <div id={`${id}-hint`} className="mt-1.5 text-sm text-slate empty:hidden">
        {error ? <span className="font-medium text-bad">{t(error)}</span> : hint}
      </div>
    </fieldset>
  );
}

export function Checkbox({ name, children, className, ...props }: { name: string; children: ReactNode } & ComponentProps<"input">) {
  const { error, aria } = useField(name);
  const t = useTranslations("errors");
  return (
    <div className={className}>
      <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
        <input type="checkbox" name={name} value="true" className="mt-0.5 size-4.5 shrink-0 accent-iris" {...props} {...aria} />
        <span>{children}</span>
      </label>
      <p id={`${aria.id}-hint`} className="mt-1 text-sm font-medium text-bad empty:hidden">{error && t(error)}</p>
    </div>
  );
}
