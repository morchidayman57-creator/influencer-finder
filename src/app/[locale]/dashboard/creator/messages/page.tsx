import { MessagesPage } from "@/components/messaging/messages-page";
import { requireType } from "@/lib/auth";

export default async function Messages({ searchParams }: PageProps<"/[locale]/dashboard/creator/messages">) {
  const { c } = await searchParams;
  return <MessagesPage account={await requireType("creator")} selected={typeof c === "string" ? c : undefined} />;
}
