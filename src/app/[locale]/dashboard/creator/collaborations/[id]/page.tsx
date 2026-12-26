import { CollaborationDetail } from "@/components/dashboard/collaboration-detail";
import { requireType } from "@/lib/auth";

export default async function Collaboration({ params }: PageProps<"/[locale]/dashboard/creator/collaborations/[id]">) {
  return <CollaborationDetail account={await requireType("creator")} id={(await params).id} />;
}
