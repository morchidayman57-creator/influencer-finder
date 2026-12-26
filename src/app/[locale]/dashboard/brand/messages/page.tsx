import { MessagesPage } from "@/components/messaging/messages-page";
import { requireType } from "@/lib/auth";

export default async function Messages({ searchParams }: PageProps<"/[locale]/dashboard/brand/messages">) {
  const { c } = await searchParams;
  return <MessagesPage account={await requireType("brand")} selected={typeof c === "string" ? c : undefined} />;
}
