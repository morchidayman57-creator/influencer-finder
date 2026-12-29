import { AccountSettings } from "@/components/dashboard/account-settings";
import { requireType } from "@/lib/auth";

export default async function SettingsPage({ searchParams }: PageProps<"/[locale]/dashboard/creator/settings">) {
  const { checkout, protect } = await searchParams;
  return <AccountSettings account={await requireType("creator")} checkoutDone={checkout === "done"} protect={typeof protect === "string" ? protect : undefined} />;
}
