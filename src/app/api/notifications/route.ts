import { NextResponse } from "next/server";
import { handle, requireUser } from "@/lib/auth";
import { notificationsCollection } from "@/lib/mongodb";
import type { NotificationDTO } from "@/lib/types";

/** Current user's recent notifications + unread count. */
export const GET = handle(async () => {
  const session = await requireUser();
  const col = await notificationsCollection();

  const docs = await col
    .find({ user_id: session.uid })
    .sort({ created_at: -1 })
    .limit(30)
    .toArray();

  const unread = await col.countDocuments({
    user_id: session.uid,
    read: false,
  });

  const items: NotificationDTO[] = docs.map((d) => ({
    id: String(d._id),
    message: d.message,
    type: d.type ?? "info",
    link: d.link,
    read: d.read,
    created_at: new Date(d.created_at).toISOString(),
  }));

  return NextResponse.json({ items, unread });
});

/** Delete all of the current user's notifications. */
export const DELETE = handle(async () => {
  const session = await requireUser();
  const col = await notificationsCollection();
  const res = await col.deleteMany({ user_id: session.uid });
  return NextResponse.json({ deleted: res.deletedCount });
});
