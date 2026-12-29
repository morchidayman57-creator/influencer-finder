"use client";

import { Copy, Download, ShieldCheck } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, useCloseDialog } from "@/components/ui/dialog";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/form";
import { Badge } from "@/components/ui/misc";
import { PasswordField } from "@/components/ui/password-field";
import { confirmTwoStep, renewRecoveryCodes, startTwoStep, stopTwoStep, type SetupState } from "@/features/account/security-actions";
import type { FormAction } from "@/lib/action";

/** Turning two-step verification on (password, QR code, first code, recovery codes), renewing the codes and turning it off. */
export function TwoStep({ enabled }: { enabled: boolean }) {
  const t = useTranslations("account.security");
  const [setup, setSetup] = useState<SetupState["setup"]>();
  const [codes, setCodes] = useState<string[]>();

  if (codes) return <RecoveryCodes codes={codes} done={() => setCodes(undefined)} />;

  if (setup && !enabled) {
    const confirm: FormAction = async (state, form) => {
      const result = await confirmTwoStep(state, form);
      if (result.ok) { setCodes(result.codes); setSetup(undefined); }
      return result;
    };
    return (
      <ActionForm action={confirm} className="space-y-5">
        <input type="hidden" name="factor" value={setup.factor} />
        <ol className="list-decimal space-y-5 pl-5 marker:font-semibold">
          <li>{t("step1")}</li>
          <li>
            {t("step2")}
            <div className="mt-3 flex flex-wrap items-center gap-5">
              <Image src={setup.qr} alt={t("qr")} width={208} height={208} unoptimized className="rounded-control border border-line bg-white p-2" />
              <p className="min-w-0 flex-1 basis-52 text-sm text-slate">{t("manual")}<code className="mt-1.5 block font-mono text-base break-all text-ink select-all">{setup.secret.replace(/(.{4})(?=.)/g, "$1 ")}</code></p>
            </div>
          </li>
          <li>{t("step3")}<TextField name="code" label={t("code")} inputMode="numeric" autoComplete="one-time-code" maxLength={9} required className="mt-3 max-w-56" /></li>
        </ol>
        <div className="flex gap-2"><SubmitButton>{t("confirm")}</SubmitButton><Button variant="ghost" onClick={() => setSetup(undefined)}>{t("cancel")}</Button></div>
      </ActionForm>
    );
  }

  if (enabled) {
    const renew: FormAction = async (state, form) => {
      const result = await renewRecoveryCodes(state, form);
      if (result.ok) setCodes(result.codes);
      return result;
    };
    return (
      <div>
        <p className="flex flex-wrap items-center gap-2 font-semibold"><ShieldCheck className="size-5 text-good" aria-hidden />{t("twoStep")}<Badge tone="good">{t("on")}</Badge></p>
        <p className="mt-1.5 max-w-[65ch] text-sm text-slate">{t("onBody")}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <PasswordDialog action={renew} trigger={t("renew")} title={t("renew")} description={t("renewBody")} confirm={t("renewConfirm")} />
          <PasswordDialog action={stopTwoStep} success={t("offDone")} trigger={t("turnOff")} title={t("turnOffTitle")} description={t("turnOffBody")} confirm={t("turnOff")} danger />
        </div>
      </div>
    );
  }

  const start: FormAction = async (state, form) => {
    const result = await startTwoStep(state, form);
    if (result.ok) setSetup(result.setup);
    return result;
  };
  return (
    <div>
      <p className="flex flex-wrap items-center gap-2 font-semibold">{t("twoStep")}<Badge>{t("off")}</Badge></p>
      <p className="mt-1.5 max-w-[65ch] text-sm text-slate">{t("offBody")}</p>
      <div className="mt-4"><PasswordDialog action={start} trigger={t("turnOn")} title={t("turnOnTitle")} description={t("turnOnBody")} confirm={t("continue")} primary /></div>
    </div>
  );
}

function PasswordDialog({ action, trigger, title, description, confirm, success, danger, primary }: { action: FormAction; trigger: string; title: string; description: string; confirm: string; success?: string; danger?: boolean; primary?: boolean }) {
  return (
    <Dialog trigger={trigger} title={title} description={description} triggerProps={{ variant: danger ? "danger-quiet" : primary ? "primary" : "secondary" }}>
      <PasswordBody {...{ action, confirm, success, danger }} />
    </Dialog>
  );
}

function PasswordBody({ action, confirm, success, danger }: { action: FormAction; confirm: string; success?: string; danger?: boolean }) {
  const t = useTranslations();
  const close = useCloseDialog();
  return (
    <ActionForm action={action} success={success} resetOnSuccess onSuccess={close} className="flex flex-col gap-4">
      <PasswordField name="current_password" label={t("account.currentPassword")} autoComplete="current-password" required />
      <div className="flex justify-end gap-2"><Button variant="secondary" onClick={close}>{t("common.cancel")}</Button><SubmitButton variant={danger ? "danger" : "primary"}>{confirm}</SubmitButton></div>
    </ActionForm>
  );
}

function RecoveryCodes({ codes, done }: { codes: string[]; done: () => void }) {
  const t = useTranslations("account.security");
  if (codes.length === 0) return <div><p className="font-semibold">{t("on")}</p><p className="mt-1.5 text-sm text-bad" role="alert">{t("codesFailed")}</p><Button variant="secondary" className="mt-4" onClick={done}>{t("codesDone")}</Button></div>;
  const download = () => {
    const url = URL.createObjectURL(new Blob([`Influencer Finder\n${t("codesTitle")}\n\n${codes.join("\n")}\n`], { type: "text/plain" }));
    Object.assign(document.createElement("a"), { href: url, download: "influencer-finder-codes.txt" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };
  return (
    <div role="status">
      <p className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-5 text-good" aria-hidden />{t("codesTitle")}</p>
      <p className="mt-1.5 max-w-[65ch] text-sm text-slate">{t("codesBody")}</p>
      <ul className="mt-4 grid gap-x-8 gap-y-1.5 rounded-control border border-line bg-mist px-5 py-4 font-mono text-[0.95rem] sm:grid-cols-2" aria-label={t("codesTitle")}>{codes.map((c) => <li key={c} className="select-all">{c}</li>)}</ul>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={download}><Download className="size-4" aria-hidden />{t("codesDownload")}</Button>
        <Button variant="secondary" onClick={() => void navigator.clipboard.writeText(codes.join("\n")).then(() => toast.success(t("codesCopied")))}><Copy className="size-4" aria-hidden />{t("codesCopy")}</Button>
        <Button onClick={done}>{t("codesDone")}</Button>
      </div>
    </div>
  );
}
