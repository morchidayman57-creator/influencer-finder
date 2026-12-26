import { Trash2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ButtonLink } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/dialog";
import { ActionForm, SelectField, SubmitButton, TextField } from "@/components/ui/form";
import { Badge, Card, CardTitle } from "@/components/ui/misc";
import { inviteTeamMember, removeTeamMember } from "@/features/brand/actions";
import type { Account } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function TeamCard({ account }: { account: Account }) {
  const [t, db] = await Promise.all([getTranslations("brand.team"), createClient()]);
  const { data } = await db.from("brand_team_members").select("*").eq("brand_id", account.id).order("created_at");
  const allowed = account.limits.maxTeamMembers > 0;
  return (
    <Card id="team">
      <CardTitle aside={!allowed && <Badge tone="brand">Business</Badge>}>{t("title")}</CardTitle>
      <p className="text-sm leading-relaxed text-slate">{t("body")}</p>
      {!!data?.length && <ul className="mt-5 divide-y divide-line border-y border-line">
        {data.map((m) => <li key={m.id} className="flex items-center gap-3 py-3"><span className="min-w-0 flex-1 truncate font-medium">{m.email}</span><Badge>{t(m.role)}</Badge><Badge tone={m.status === "active" ? "good" : "warn"}>{t(m.status)}</Badge>
          <ConfirmAction action={removeTeamMember} fields={{ id: m.id }} title={t("removeTitle", { email: m.email })} confirm={t("remove")} success={t("removed")} triggerProps={{ size: "icon", "aria-label": t("removeTitle", { email: m.email }) }} trigger={<Trash2 className="size-4" aria-hidden />} /></li>)}
      </ul>}
      {allowed ? (
        <ActionForm action={inviteTeamMember} success={t("invited_toast")} resetOnSuccess className="mt-5">
          <div className="grid items-start gap-4 sm:grid-cols-[1fr_10rem]"><TextField name="email" type="email" label={t("email")} required /><SelectField name="role" label={t("role")} options={(["viewer", "editor"] as const).map((r) => ({ value: r, label: t(r) }))} /></div>
          <p className="mt-3 text-sm text-slate">{t("noEmail")}</p>
          <SubmitButton variant="secondary" className="mt-4">{t("invite")}</SubmitButton>
        </ActionForm>
      ) : <ButtonLink href="/pricing" variant="secondary" className="mt-5">{t("upgrade")}</ButtonLink>}
    </Card>
  );
}
