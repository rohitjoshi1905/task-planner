import "server-only";
import type { Collection } from "mongodb";
import { notificationsCollection } from "./mongodb";
import type { AppNotification } from "./types";

let indexReady = false;

/** Ensures a TTL index so notifications auto-delete 30 days after creation. */
async function ensureIndexes(col: Collection<AppNotification>): Promise<void> {
  if (indexReady) return;
  indexReady = true;
  try {
    await col.createIndex(
      { created_at: 1 },
      { expireAfterSeconds: 60 * 60 * 24 * 30 },
    );
  } catch {
    indexReady = false; // allow a retry on the next call if it failed
  }
}

/** Inserts an in-app notification for a user. */
export async function notify(
  userId: string,
  message: string,
  opts?: { type?: "assignment" | "info"; link?: string },
): Promise<void> {
  const col = await notificationsCollection();
  await ensureIndexes(col);
  await col.insertOne({
    user_id: userId,
    message,
    type: opts?.type ?? "info",
    link: opts?.link,
    read: false,
    created_at: new Date(),
  });
}
