import { AccountSettings } from "@/components/dashboard/account-settings";
import { requireType } from "@/lib/auth";

export default async function SettingsPage({ searchParams }: PageProps<"/[locale]/dashboard/brand/settings">) {
  return <AccountSettings account={await requireType("brand")} checkoutDone={(await searchParams).checkout === "done"} />;
}
