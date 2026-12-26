"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("common.crash");
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="shell flex min-h-[70dvh] flex-col items-start justify-center gap-5">
      <h1 className="text-3xl font-semibold">{t("title")}</h1>
      <p className="max-w-md text-slate">{t("body")}</p>
      {error.digest && <p className="text-sm text-slate">{t("reference", { id: error.digest })}</p>}
      <Button onClick={reset}>{t("retry")}</Button>
    </main>
  );
}
