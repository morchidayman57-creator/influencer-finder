import { AdminUsers } from "@/components/dashboard/admin-users";

export default async function Page({ searchParams }: PageProps<"/[locale]/admin/users">) {
  return <AdminUsers search={await searchParams} mode="users" />;
}
