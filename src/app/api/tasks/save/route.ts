import { NextResponse, type NextRequest } from "next/server";
import { handle, HttpError, requireUser } from "@/lib/auth";
import { tasksCollection, usersCollection } from "@/lib/mongodb";
import {
  formatPretty,
  getDayName,
  getPreviousWorkDay,
  getTodayStr,
} from "@/lib/dates";
import { notify } from "@/lib/notifications";

const FIELDS = [
  "status",
  "assign_website",
  "task_assign_no",
  "other_tasks",
  "task_updates",
  "additional",
  "note",
  "total_pages_done",
] as const;

// A save is worth notifying admins about only if one of these actually changed.
const CHANGE_FIELDS = [
  "status",
  "total_pages_done",
  "task_updates",
  "additional",
  "note",
] as const;

/** Upsert the current user's task for today (or a specific date). */
export const POST = handle(async (request: NextRequest) => {
  const session = await requireUser();
  const body = await request.json().catch(() => ({}));

  const targetDate: string = body?.date || getTodayStr();
  const dayName = getDayName(targetDate);

  const set: Record<string, unknown> = { updated_at: new Date() };
  for (const f of FIELDS) {
    if (body[f] !== undefined) {
      set[f] = f === "total_pages_done" ? Number(body[f]) || 0 : body[f];
    }
  }

  const tasks = await tasksCollection();
  const existing = await tasks.findOne({ user_id: session.uid, date: targetDate });

  // Enforce which dates a user may fill: today, the previous work day, a date
  // that already has a task (edit), or an admin-granted backfill date.
  const today = getTodayStr();
  let allowed =
    targetDate === today ||
    targetDate === getPreviousWorkDay() ||
    Boolean(existing);
  if (!allowed) {
    const users = await usersCollection();
    const userDoc = await users.findOne(
      { uid: session.uid },
      { projection: { backfill_dates: 1 } },
    );
    allowed = (userDoc?.backfill_dates ?? []).includes(targetDate);
  }
  if (targetDate > today || !allowed) {
    throw new HttpError(
      403,
      "You don't have permission to fill this date. Ask an admin to grant access.",
    );
  }

  await tasks.updateOne(
    { user_id: session.uid, date: targetDate },
    {
      $set: set,
      $setOnInsert: {
        user_id: session.uid,
        date: targetDate,
        owner_name: session.name || session.email || "Unknown",
        planner: dayName,
        created_at: new Date(),
      },
    },
    { upsert: true },
  );

  // Notify admins when a user first submits or makes a meaningful change.
  const isNew = !existing;
  const prev = existing as Record<string, unknown> | null;
  const changed =
    isNew ||
    CHANGE_FIELDS.some(
      (f) => f in set && String(set[f] ?? "") !== String(prev?.[f] ?? ""),
    );

  if (changed) {
    const users = await usersCollection();
    const admins = await users
      .find({ role: "admin" }, { projection: { uid: 1 } })
      .toArray();

    const who = session.name || session.email;
    const status = String(set.status ?? existing?.status ?? "Not Started");
    const verb = isNew ? "submitted" : "updated";
    const message = `${who} ${verb} their task for ${formatPretty(targetDate)} — ${status}`;

    await Promise.all(
      admins
        .filter((a) => a.uid && a.uid !== session.uid)
        .map((a) => notify(a.uid, message, { type: "info", link: "/admin" })),
    );
  }

  return NextResponse.json({ message: "Task saved" });
});
