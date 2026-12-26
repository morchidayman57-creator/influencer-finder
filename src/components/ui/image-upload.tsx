"use client";

import { ImageUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import type { FormAction } from "@/lib/action";
import { buttonClass } from "./button";
import { ActionForm } from "./form";

/** Uploads as soon as a file is chosen. */
export function ImageUpload({ action, label, success }: { action: FormAction; label: string; success: string }) {
  const t = useTranslations("common");
  const input = useRef<HTMLInputElement>(null);
  const submit = () => { if (input.current?.files?.length) input.current.form?.requestSubmit(); };
  // On a slow connection a file can be chosen before this code has loaded.
  useEffect(submit, []);
  return (
    <div>
      <ActionForm action={action} success={success} resetOnSuccess>
        <label className={buttonClass({ variant: "secondary" }, "cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-iris")}>
          <ImageUp className="size-4" aria-hidden />{label}
          <input type="file" name="image" accept="image/png,image/jpeg,image/webp" className="sr-only" ref={input} onChange={submit} />
        </label>
        <p className="mt-2 text-sm text-slate">{t("imageHint")}</p>
      </ActionForm>
    </div>
  );
}
