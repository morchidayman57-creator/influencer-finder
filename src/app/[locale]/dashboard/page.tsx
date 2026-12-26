import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { requireAccount } from "@/lib/auth";

export default async function DashboardIndex() {
  const account = await requireAccount();
  redirect({ href: `/dashboard/${account.profile.account_type}`, locale: await getLocale() });
}
