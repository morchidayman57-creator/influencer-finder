import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getAccount } from "@/lib/auth";

type Notification = { type: string; data: unknown; read_at: string | null };

/** Notifications store facts, not sentences, so they read correctly in either language. */
export async function NotificationText({ notification }: { notification: Notification }) {
  const [t, account] = await Promise.all([getTranslations("notifications"), getAccount()]);
  const data = (notification.data ?? {}) as Record<string, string | number | null>;
  const base = `/dashboard/${account?.profile.account_type ?? "creator"}`;
  const href = data.request_id ? `${base}/collaborations/${data.request_id}`
    : notification.type.startsWith("profile_") ? `${base}/profile`
    : /^(plan_|payment_)/.test(notification.type) ? `${base}/settings#billing`
    : notification.type.startsWith("security_") ? `${base}/settings#security` : null;
  const values = { name: String(data.name ?? t("someone")), campaign: String(data.campaign_name ?? ""), rating: Number(data.rating ?? 0), reason: String(data.reason ?? ""), plan: String(data.plan ?? ""), device: String(data.device ?? t("someDevice")) };
  const text = t.has(`types.${notification.type}`) ? t(`types.${notification.type}`, values) : t("types.unknown");
  const className = notification.read_at ? "" : "font-semibold";
  return href ? <Link href={href} className={`${className} hover:underline`}>{text}</Link> : <span className={className}>{text}</span>;
}
