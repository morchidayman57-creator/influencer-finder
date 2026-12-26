import { AdminUsers } from "@/components/dashboard/admin-users";

export default async function Page({ searchParams }: PageProps<"/[locale]/admin/moderation">) {
  return <AdminUsers search={await searchParams} mode="moderation" />;
}
