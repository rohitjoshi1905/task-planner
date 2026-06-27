import "server-only";
import { notificationsCollection } from "./mongodb";

/** Inserts an in-app notification for a user. */
export async function notify(
  userId: string,
  message: string,
  opts?: { type?: "assignment" | "info"; link?: string },
): Promise<void> {
  const col = await notificationsCollection();
  await col.insertOne({
    user_id: userId,
    message,
    type: opts?.type ?? "info",
    link: opts?.link,
    read: false,
    created_at: new Date(),
  });
}
