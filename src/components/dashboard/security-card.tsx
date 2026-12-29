import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm, SubmitButton } from "@/components/ui/form";
import { Badge, Card, CardTitle, Notice } from "@/components/ui/misc";
import { endOtherSessions, endSession } from "@/features/account/security-actions";
import { Link } from "@/i18n/navigation";
import type { Account } from "@/lib/auth";
import { deviceName } from "@/lib/security/device";
import { createClient } from "@/lib/supabase/server";
import { TwoStep } from "./two-step";

/** Two-step verification and the devices that are signed in. */
export async function SecurityCard({ account, reason }: { account: Account; reason?: string }) {
  const [t, locale, db] = await Promise.all([getTranslations("account.security"), getLocale(), createClient()]);
  const { data: sessions } = await db.rpc("my_sessions");
  const when = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: account.profile.timezone });
  return (
    <Card id="security" className="scroll-mt-6">
      <CardTitle>{t("title")}</CardTitle>
      {account.isAdmin && !account.twoStep && <Notice tone="warn" className="mb-5">{t("adminNeeds")}</Notice>}
      {account.isAdmin && account.strong && reason === "admin" && <Notice tone="good" className="mb-5">{t.rich("adminReady", { link: (c) => <Link href="/admin" className="font-semibold underline">{c}</Link> })}</Notice>}
      {reason === "recovered" && !account.twoStep && <Notice tone="warn" className="mb-5">{t("recovered")}</Notice>}
      <TwoStep enabled={account.twoStep} />
      <div className="mt-6 border-t border-line pt-5">
        <h3 className="font-semibold">{t("devices")}</h3>
        <p className="mt-1 text-sm text-slate">{t("devicesBody")}</p>
        <ul className="mt-3 divide-y divide-line">
          {(sessions ?? []).map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
              <div className="min-w-0"><p className="flex flex-wrap items-center gap-2 font-medium">{deviceName(s.user_agent) ?? t("unknownDevice")}{s.is_current && <Badge tone="brand">{t("thisDevice")}</Badge>}</p>
                <p className="text-sm text-slate">{t("lastSeen", { date: when.format(new Date(s.last_seen_at)) })}</p></div>
              {!s.is_current && <ActionForm action={endSession} success={t("ended")}><input type="hidden" name="session" value={s.id} /><SubmitButton variant="secondary" size="sm">{t("end")}</SubmitButton></ActionForm>}
            </li>
          ))}
        </ul>
        {(sessions?.length ?? 0) > 1 && <ActionForm action={endOtherSessions} success={t("othersEnded")} className="mt-2"><SubmitButton variant="secondary">{t("endOthers")}</SubmitButton></ActionForm>}
      </div>
    </Card>
  );
}
