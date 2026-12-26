import { AccountSettings } from "@/components/dashboard/account-settings";
import { requireType } from "@/lib/auth";

export default async function SettingsPage({ searchParams }: PageProps<"/[locale]/dashboard/creator/settings">) {
  return <AccountSettings account={await requireType("creator")} checkoutDone={(await searchParams).checkout === "done"} />;
}
