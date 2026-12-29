import { AccountSettings } from "@/components/dashboard/account-settings";
import { requireType } from "@/lib/auth";

export default async function SettingsPage({ searchParams }: PageProps<"/[locale]/dashboard/brand/settings">) {
  const { checkout, protect } = await searchParams;
  return <AccountSettings account={await requireType("brand")} checkoutDone={checkout === "done"} protect={typeof protect === "string" ? protect : undefined} />;
}
