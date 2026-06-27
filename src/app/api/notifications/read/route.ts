import { NextResponse } from "next/server";
import { handle, requireUser } from "@/lib/auth";
import { notificationsCollection } from "@/lib/mongodb";

/** Mark all of the current user's notifications as read. */
export const POST = handle(async () => {
  const session = await requireUser();
  const col = await notificationsCollection();
  await col.updateMany(
    { user_id: session.uid, read: false },
    { $set: { read: true } },
  );
  return NextResponse.json({ message: "ok" });
});
