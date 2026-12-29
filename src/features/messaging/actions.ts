"use server";

import { getLocale } from "next-intl/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import { databaseFailure, failure, parseForm, success, type ActionState } from "@/lib/action";
import { requireAccount } from "@/lib/auth";
import { MESSAGE_PAGE } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";

const body = z.string().trim().min(1, "required").max(4000, "too_long");

export async function startConversation(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAccount();
  const { data, failed } = parseForm(z.object({ creator: z.uuid(), body }), form);
  if (failed) return failed;
  const { data: id, error } = await (await createClient()).rpc("start_conversation", { p_creator: data.creator, p_body: data.body });
  if (error) return databaseFailure(error);
  return redirect({ href: { pathname: "/dashboard/brand/messages", query: { c: id } }, locale: await getLocale() });
}

export async function sendMessage(conversation: string, text: string): Promise<ActionState & { message?: { id: string; body: string; created_at: string; sender_id: string } }> {
  const account = await requireAccount();
  const parsed = z.object({ conversation: z.uuid(), text: body }).safeParse({ conversation, text });
  if (!parsed.success) return failure("message_invalid");
  const { data, error } = await (await createClient()).from("messages")
    .insert({ conversation_id: parsed.data.conversation, sender_id: account.id, body: parsed.data.text })
    .select("id, body, created_at, sender_id").single();
  return error ? databaseFailure(error) : { ...success(), message: data };
}

/** Earlier messages of a conversation, newest first. Row level security limits it to the participants. */
export async function olderMessages(conversation: string, before: string) {
  await requireAccount();
  const parsed = z.object({ conversation: z.uuid(), before: z.iso.datetime({ offset: true }) }).safeParse({ conversation, before });
  if (!parsed.success) return null;
  const { data } = await (await createClient()).from("messages").select("id, body, created_at, sender_id")
    .eq("conversation_id", parsed.data.conversation).lt("created_at", parsed.data.before).order("created_at", { ascending: false }).limit(MESSAGE_PAGE);
  return data;
}

export async function markRead(conversation: string) {
  if (!z.uuid().safeParse(conversation).success) return;
  await (await createClient()).rpc("mark_conversation_read", { p_conversation: conversation });
  revalidatePath("/[locale]/dashboard", "layout"); // the unread counters
}

export async function setBlocked(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAccount();
  const { data, failed } = parseForm(z.object({ conversation: z.uuid(), blocked: z.enum(["true", "false"]) }), form);
  if (failed) return failed;
  const { error } = await (await createClient()).rpc("set_conversation_blocked", { p_conversation: data.conversation, p_blocked: data.blocked === "true" });
  return error ? databaseFailure(error) : success();
}
