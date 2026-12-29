"use client";

import { Check, Circle, Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { checkPassword, PASSWORD_RULES } from "@/lib/security/password";
import { control, Shell, useField, type FieldProps } from "./form";

/**
 * A password box that can be shown. With `rules`, it also ticks off what a new password still needs.
 * `personal` lists words the password must not lean on, and `personalFields` names other boxes of the form
 * that hold such words. The server applies the same rules and has the last word.
 */
export function PasswordField({ name, label, hint, className, rules, personal = [], personalFields = [], ...props }:
  Omit<FieldProps, "optional"> & Omit<ComponentProps<"input">, "type"> & { rules?: boolean; personal?: string[]; personalFields?: string[] }) {
  const t = useTranslations("auth.password");
  const { id, error, aria } = useField(name);
  const input = useRef<HTMLInputElement>(null);
  const [visible, setVisible] = useState(false);
  const [passed, setPassed] = useState(() => checkPassword(""));

  const update = () => {
    const form = input.current?.form;
    const typed = personalFields.map((f) => (form?.elements.namedItem(f) as HTMLInputElement | null)?.value ?? "");
    setPassed(checkPassword(input.current?.value ?? "", [...personal, ...typed]));
  };
  useEffect(() => {
    const form = input.current?.form;
    const clear = () => { setPassed(checkPassword("")); setVisible(false); };
    form?.addEventListener("reset", clear);
    return () => form?.removeEventListener("reset", clear);
  }, []);

  return (
    <Shell {...{ id, label, hint, error, className }}>
      <div className="relative">
        <input ref={input} name={name} className={cn(control, "h-11 pr-12")} maxLength={200} spellCheck={false} autoCapitalize="none" {...props} type={visible ? "text" : "password"}
          onInput={rules ? update : undefined} {...aria} aria-describedby={rules ? `${id}-hint ${id}-rules` : aria["aria-describedby"]} />
        <button type="button" onClick={() => setVisible(!visible)} aria-label={t(visible ? "hide" : "show")} aria-controls={id}
          className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-control text-slate hover:text-ink">
          {visible ? <EyeOff className="size-4.5" aria-hidden /> : <Eye className="size-4.5" aria-hidden />}
        </button>
      </div>
      {rules && (
        <ul id={`${id}-rules`} className="mt-1 space-y-1 text-sm">
          {PASSWORD_RULES.map((rule) => (
            <li key={rule} className={cn("flex items-start gap-2", passed[rule] ? "text-good" : "text-slate")}>
              {passed[rule] ? <Check className="mt-0.5 size-4 shrink-0" strokeWidth={2.5} aria-hidden /> : <Circle className="mt-0.5 size-4 shrink-0 opacity-50" aria-hidden />}
              <span>{t(`rules.${rule}`)}{passed[rule] && <span className="sr-only"> {t("met")}</span>}</span>
            </li>
          ))}
        </ul>
      )}
    </Shell>
  );
}
