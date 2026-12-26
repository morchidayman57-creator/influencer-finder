import { requireType } from "@/lib/auth";

export default async function BrandLayout({ children }: { children: React.ReactNode }) {
  await requireType("brand");
  return children;
}
