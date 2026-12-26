import { MessageSquare } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import type { Account } from "@/lib/auth";
import { MESSAGE_PAGE as PAGE } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { Messenger } from "./messenger";

export async function MessagesPage({ account, selected }: { account: Account; selected?: string }) {
  const type = account.profile.account_type;
  const [t, db] = await Promise.all([getTranslations("messaging"), createClient()]);
  const { data: conversations } = await db.rpc("list_conversations");
  const current = conversations?.find((c) => c.id === selected);
  const { data: messages } = current
    ? await db.from("messages").select("id, body, created_at, sender_id").eq("conversation_id", current.id).order("created_at", { ascending: false }).limit(PAGE)
    : { data: [] };
  return (
    <>
      <PageHeader title={t("title")} />
      {conversations?.length ? <Messenger key={current?.id ?? "none"} base={`/dashboard/${type}/messages`} userId={account.id} timeZone={account.profile.timezone} conversations={conversations} current={current ?? null} initial={(messages ?? []).toReversed()} />
        : <EmptyState icon={MessageSquare} title={t("empty.title")} action={type === "brand" ? <ButtonLink href="/explore">{t("empty.find")}</ButtonLink> : undefined}>{t(`empty.${type}`)}</EmptyState>}
    </>
  );
}
