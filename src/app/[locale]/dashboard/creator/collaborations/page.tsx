import { CollaborationList } from "@/components/dashboard/collaboration-list";
import { requireType } from "@/lib/auth";

export default async function Collaborations({ searchParams }: PageProps<"/[locale]/dashboard/creator/collaborations">) {
  const { status, page } = await searchParams;
  return <CollaborationList account={await requireType("creator")} status={status} page={page} />;
}
