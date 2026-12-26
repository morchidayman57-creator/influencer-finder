import { CollaborationDetail } from "@/components/dashboard/collaboration-detail";
import { requireType } from "@/lib/auth";

export default async function Collaboration({ params }: PageProps<"/[locale]/dashboard/brand/collaborations/[id]">) {
  return <CollaborationDetail account={await requireType("brand")} id={(await params).id} />;
}
