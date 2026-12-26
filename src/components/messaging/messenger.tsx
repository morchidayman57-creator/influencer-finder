"use client";

import { ArrowLeft, Ban, Send } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { ReportDialog } from "@/components/creator/report-dialog";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/dialog";
import { Avatar } from "@/components/ui/misc";
import { markRead, sendMessage, setBlocked } from "@/features/messaging/actions";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { MESSAGE_PAGE as PAGE } from "@/lib/constants";
import { publicImage } from "@/lib/storage";
import { createClient } from "@/lib/supabase/client";
import { subscribeSignedIn } from "@/lib/supabase/live";
import type { Database } from "@/types/database";

type Conversation = Database["public"]["Functions"]["list_conversations"]["Returns"][number];
type Message = { id: string; body: string; created_at: string; sender_id: string };

const merge = (list: Message[], added: Message[]) =>
  [...new Map([...list, ...added].map((m) => [m.id, m])).values()].sort((a, b) => a.created_at.localeCompare(b.created_at));

export function Messenger({ base, userId, timeZone, conversations, current, initial }: { base: string; userId: string; timeZone: string; conversations: Conversation[]; current: Conversation | null; initial: Message[] }) {
  const t = useTranslations("messaging");
  const locale = useLocale();
  const stamp = new Intl.DateTimeFormat(locale, { dateStyle: "short", timeZone });
  return (
    <div className="grid h-[calc(100dvh-12.5rem)] min-h-[26rem] overflow-hidden rounded-card border border-line bg-white shadow-soft lg:grid-cols-[20rem_1fr]">
      <nav aria-label={t("conversations")} className={cn("overflow-y-auto border-line lg:block lg:border-r", current && "hidden")}>
        <ul>
          {conversations.map((c) => (
            <li key={c.id}>
              <Link href={`${base}?c=${c.id}`} aria-current={c.id === current?.id ? "page" : undefined} className={cn("flex items-center gap-3 border-b border-line px-4 py-3.5 hover:bg-mist", c.id === current?.id && "bg-lilac hover:bg-lilac")}>
                <Avatar src={publicImage(c.other_is_brand ? "logos" : "avatars", c.other_image)} name={c.other_name ?? "?"} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2"><strong className="truncate">{c.other_name}</strong><time dateTime={c.last_message_at} className="shrink-0 text-xs text-slate">{stamp.format(new Date(c.last_message_at))}</time></span>
                  <span className="flex items-center gap-2"><span className={cn("min-w-0 flex-1 truncate text-sm", c.unread > 0 ? "font-semibold" : "text-slate")}>{c.last_sender_id === userId && `${t("you")} `}{c.last_message}</span>
                    {c.unread > 0 && c.id !== current?.id && <span className="rounded-full bg-iris px-2 py-0.5 text-xs font-bold text-white">{c.unread}<span className="sr-only"> {t("unread")}</span></span>}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {current ? <Thread {...{ base, userId, timeZone, current, initial }} /> : <p className="hidden place-items-center p-8 text-slate lg:grid">{t("choose")}</p>}
    </div>
  );
}

function Thread({ base, userId, timeZone, current, initial }: { base: string; userId: string; timeZone: string; current: Conversation; initial: Message[] }) {
  const t = useTranslations("messaging");
  const e = useTranslations("errors");
  const locale = useLocale();
  const [extra, setExtra] = useState<Message[]>([]); // sent, received live or loaded from history since the page was rendered
  const [readAt, setReadAt] = useState(current.other_last_read_at);
  const [more, setMore] = useState(initial.length === PAGE);
  const [draft, setDraft] = useState("");
  const [pending, start] = useTransition();
  const list = useRef<HTMLDivElement>(null);
  const messages = merge(initial, extra);
  const last = messages.at(-1);
  const otherRead = [readAt, current.other_last_read_at].filter(Boolean).sort().at(-1);

  useEffect(() => {
    void markRead(current.id);
    const stop = subscribeSignedIn(`conversation-${current.id}`, (channel) => channel
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${current.id}` }, ({ new: row }) => {
        setExtra((l) => merge(l, [row as Message]));
        if (row.sender_id !== userId && document.visibilityState === "visible") void markRead(current.id);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "conversation_participants", filter: `conversation_id=eq.${current.id}` }, ({ new: row }) => {
        if (row.user_id !== userId) setReadAt(row.last_read_at);
      }));
    const onFocus = () => document.visibilityState === "visible" && void markRead(current.id);
    document.addEventListener("visibilitychange", onFocus);
    return () => { document.removeEventListener("visibilitychange", onFocus); stop(); };
  }, [current.id, userId]);

  useLayoutEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [last?.id]);

  const loadOlder = async () => {
    const { data } = await createClient().from("messages").select("id, body, created_at, sender_id").eq("conversation_id", current.id).lt("created_at", messages[0]!.created_at).order("created_at", { ascending: false }).limit(PAGE);
    setExtra((l) => merge(l, data ?? []));
    setMore(data?.length === PAGE);
  };
  const send = () => {
    const text = draft.trim();
    if (!text || pending) return;
    start(async () => {
      const result = await sendMessage(current.id, text);
      if (result.message) { setExtra((l) => merge(l, [result.message!])); setDraft(""); } else toast.error(e(result.error ?? "unexpected"));
    });
  };
  const time = new Intl.DateTimeFormat(locale, { timeStyle: "short", timeZone });
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone });

  return (
    <section className="flex min-h-0 min-w-0 flex-col" aria-label={t("with", { name: current.other_name })}>
      <header className="flex items-center gap-3 border-b border-line px-4 py-3">
        <Link href={base} aria-label={t("back")} className="grid size-9 place-items-center rounded-control hover:bg-lilac lg:hidden"><ArrowLeft className="size-5" /></Link>
        <Avatar src={publicImage(current.other_is_brand ? "logos" : "avatars", current.other_image)} name={current.other_name ?? "?"} className="size-10" />
        <h2 className="min-w-0 flex-1 truncate text-lg font-semibold">{current.other_username ? <Link href={`/creators/${current.other_username}`} className="hover:underline">{current.other_name}</Link> : current.other_name}</h2>
        <ConfirmAction action={setBlocked} fields={{ conversation: current.id, blocked: String(!current.blocked_by_me) }} danger={!current.blocked_by_me}
          title={t(current.blocked_by_me ? "unblockTitle" : "blockTitle", { name: current.other_name })} description={t(current.blocked_by_me ? "unblockBody" : "blockBody")} confirm={t(current.blocked_by_me ? "unblock" : "block")}
          trigger={<><Ban className="size-4" aria-hidden /><span className="max-sm:sr-only">{t(current.blocked_by_me ? "unblock" : "block")}</span></>} triggerProps={{ variant: "ghost" }} />
      </header>
      <div ref={list} role="log" aria-live="polite" aria-label={t("history")} tabIndex={0} className="min-h-0 flex-1 space-y-1.5 overflow-y-auto bg-mist px-4 py-5">
        {more && <div className="pb-3 text-center"><Button variant="secondary" size="sm" onClick={loadOlder}>{t("older")}</Button></div>}
        {messages.map((m, i) => {
          const mine = m.sender_id === userId;
          const newDay = i === 0 || date.format(new Date(messages[i - 1]!.created_at)) !== date.format(new Date(m.created_at));
          return (
            <div key={m.id}>
              {newDay && <p className="py-3 text-center text-xs font-medium text-slate">{date.format(new Date(m.created_at))}</p>}
              <div className={cn("group flex items-end gap-1", mine ? "justify-end" : "justify-start")}>
                <div className={cn("max-w-[min(34rem,85%)] rounded-2xl px-4 py-2.5", mine ? "rounded-br-md bg-iris text-white" : "rounded-bl-md border border-line bg-white")}>
                  <p className="leading-relaxed break-words whitespace-pre-wrap">{m.body}</p>
                  <time dateTime={m.created_at} className={cn("mt-0.5 block text-right text-xs", mine ? "text-white/85" : "text-slate")}>{time.format(new Date(m.created_at))}</time>
                </div>
                {!mine && <ReportDialog type="message" target={m.id} iconOnly triggerProps={{ size: "icon", className: "size-8 text-slate opacity-60 hover:opacity-100 focus-visible:opacity-100" }} />}
              </div>
            </div>
          );
        })}
        {last?.sender_id === userId && otherRead && otherRead >= last.created_at && <p className="text-right text-xs text-slate">{t("read")}</p>}
      </div>
      {current.blocked ? <p className="border-t border-line p-4 text-center text-sm text-slate">{t(current.blocked_by_me ? "blockedByMe" : "blocked")}</p> : (
        <form className="flex items-end gap-2 border-t border-line p-3" onSubmit={(ev) => { ev.preventDefault(); send(); }}>
          <textarea aria-label={t("write")} placeholder={t("write")} rows={1} value={draft} maxLength={4000} onChange={(ev) => setDraft(ev.target.value)}
            onKeyDown={(ev) => { if (ev.key === "Enter" && !ev.shiftKey && !ev.nativeEvent.isComposing) { ev.preventDefault(); send(); } }}
            className="field-sizing-content max-h-40 min-h-11 flex-1 resize-none rounded-control border border-field/70 px-3.5 py-2.5" />
          <Button type="submit" pending={pending} disabled={!draft.trim()} aria-label={t("send")}>{!pending && <Send className="size-4" aria-hidden />}<span className="max-sm:hidden">{t("send")}</span></Button>
        </form>
      )}
    </section>
  );
}
