import { useTranslations } from "next-intl";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";

export default function NotFound() {
  const t = useTranslations("common.notFound");
  return (
    <main className="shell flex min-h-dvh flex-col items-start justify-center gap-5">
      <Logo />
      <h1 className="text-4xl font-semibold">{t("title")}</h1>
      <p className="max-w-md text-slate">{t("body")}</p>
      <div className="flex flex-wrap gap-3"><ButtonLink href="/explore">{t("explore")}</ButtonLink><ButtonLink href="/" variant="secondary">{t("home")}</ButtonLink></div>
    </main>
  );
}
