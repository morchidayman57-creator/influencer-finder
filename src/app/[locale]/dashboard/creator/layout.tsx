import { requireType } from "@/lib/auth";

export default async function CreatorLayout({ children }: { children: React.ReactNode }) {
  await requireType("creator");
  return children;
}
