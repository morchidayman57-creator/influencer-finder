import { Bell, MessageSquare } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { NotificationText } from "@/components/dashboard/notification-text";
import { Avatar, Badge, Card, CardTitle, type Tone } from "@/components/ui/misc";
import { Link } from "@/i18n/navigation";
import type { CollaborationStatus } from "@/lib/constants";
import { dateTime } from "@/lib/format";
import { publicImage } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";

const TONES: Record<CollaborationStatus, Tone> = { pending: "warn", accepted: "good", rejected: "bad", negotiation: "brand", cancelled: "neutral", completed: "dark" };
export async function StatusBadge({ status }: { status: CollaborationStatus }) {
  const t = await getTranslations("options.collaborationStatus");
  return <Badge tone={TONES[status]}>{t(status)}</Badge>;
}

export const cardLink = "text-sm font-semibold text-iris-dark hover:underline";

const Quiet = ({ icon: Icon, children }: { icon: typeof Bell; children: ReactNode }) => (
  <p className="flex items-center gap-3 rounded-control bg-mist px-4 py-5 text-sm text-slate"><Icon className="size-5 shrink-0" aria-hidden />{children}</p>
);

export async function RecentActivity({ timeZone }: { timeZone: string }) {
  const [t, locale, db] = await Promise.all([getTranslations("account.overview"), getLocale(), createClient()]);
  const { data } = await db.from("notifications").select("*").order("created_at", { ascending: false }).limit(6);
  return (
    <Card>
      <CardTitle aside={<Link href="/dashboard/notifications" className={cardLink}>{t("seeAll")}</Link>}>{t("activity")}</CardTitle>
      {data?.length ? (
        <ul className="divide-y divide-line">
          {data.map((n) => <li key={n.id} className="py-3 first:pt-0 last:pb-0"><NotificationText notification={n} /><p className="mt-0.5 text-sm text-slate">{dateTime(locale, n.created_at, timeZone)}</p></li>)}
        </ul>
      ) : <Quiet icon={Bell}>{t("noActivity")}</Quiet>}
    </Card>
  );
}

export async function RecentMessages({ base, timeZone }: { base: string; timeZone: string }) {
  const [t, locale, db] = await Promise.all([getTranslations("account.overview"), getLocale(), createClient()]);
  const { data } = await db.rpc("list_conversations");
  const list = (data ?? []).slice(0, 5);
  return (
    <Card>
      <CardTitle aside={<Link href={base} className={cardLink}>{t("seeAll")}</Link>}>{t("messages")}</CardTitle>
      {list.length ? (
        <ul className="-mx-2">
          {list.map((c) => (
            <li key={c.id}>
              <Link href={`${base}?c=${c.id}`} className="flex items-center gap-3 rounded-control p-2 hover:bg-mist">
                <Avatar src={publicImage(c.other_is_brand ? "logos" : "avatars", c.other_image)} name={c.other_name ?? "?"} />
                <span className="min-w-0 flex-1"><span className="flex items-baseline justify-between gap-2"><strong className="truncate">{c.other_name}</strong><span className="shrink-0 text-xs text-slate">{dateTime(locale, c.last_message_at, timeZone)}</span></span>
                  <span className="block truncate text-sm text-slate">{c.last_message}</span></span>
                {c.unread > 0 && <Badge tone="brand">{c.unread}</Badge>}
              </Link>
            </li>
          ))}
        </ul>
      ) : <Quiet icon={MessageSquare}>{t("noMessages")}</Quiet>}
    </Card>
  );
}
