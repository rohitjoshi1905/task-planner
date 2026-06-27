import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AppHeader } from "@/components/app-header";
import { HistoryClient } from "./history-client";

export default async function HistoryPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <>
      <AppHeader user={session} />
      <HistoryClient user={session} />
    </>
  );
}
