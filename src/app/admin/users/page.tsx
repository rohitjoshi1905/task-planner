import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AppHeader } from "@/components/app-header";
import { ManageUsersClient } from "./manage-users-client";

export default async function ManageUsersPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "admin") redirect("/dashboard");

  return (
    <>
      <AppHeader user={session} />
      <ManageUsersClient />
    </>
  );
}
