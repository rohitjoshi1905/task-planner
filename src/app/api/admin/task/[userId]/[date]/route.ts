import { NextResponse, type NextRequest } from "next/server";
import { handle, HttpError, requireAdmin } from "@/lib/auth";
import { tasksCollection, usersCollection } from "@/lib/mongodb";
import { formatPretty, getDayName } from "@/lib/dates";
import { notify } from "@/lib/notifications";
import type { Task } from "@/lib/types";

type Ctx = { params: Promise<{ userId: string; date: string }> };

const ASSIGN_FIELDS = ["assign_website", "task_assign_no", "other_tasks"] as const;

/** Pulls assignment fields from an update payload to persist onto the user. */
function pickAssignments(src: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of ASSIGN_FIELDS) {
    if (f in src) out[f] = src[f];
  }
  return out;
}

/** True if the update assigns new/changed work vs the existing task. */
function assignmentChanged(
  update: Record<string, unknown>,
  existing: Task | null,
): boolean {
  return ASSIGN_FIELDS.some((f) => {
    if (!(f in update)) return false;
    const next = String(update[f] ?? "").trim();
    const prev = String((existing?.[f] as string | undefined) ?? "").trim();
    return next.length > 0 && next !== prev;
  });
}

/** Builds a friendly notification message from the assignment payload. */
function assignmentMessage(date: string, update: Record<string, unknown>): string {
  const site = String(update.assign_website ?? "").split("\n")[0].trim();
  const taskNo = String(update.task_assign_no ?? "").split("\n")[0].trim();
  const bits = [site, taskNo && `Task ${taskNo}`].filter(Boolean);
  const detail = bits.length ? ` — ${bits.join(" · ")}` : "";
  return `New work assigned for ${formatPretty(date)}${detail}`;
}

/** Admin: update (or create) any task by user_id + date. */
export const PUT = handle(async (request: NextRequest, ctx: Ctx) => {
  await requireAdmin();
  const { userId, date } = await ctx.params;

  const update = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  update.updated_at = new Date();

  const tasks = await tasksCollection();
  const users = await usersCollection();

  const existing = await tasks.findOne({ user_id: userId, date });
  const shouldNotify = assignmentChanged(update, existing);

  let message: string;

  if (!existing) {
    // No existing task -> create one (mirrors the legacy backend upsert).
    const user = await users.findOne({ uid: userId });
    if (!user) throw new HttpError(404, "User not found to assign task to");

    await tasks.insertOne({
      user_id: userId,
      date,
      owner_name: user.name ?? "Unknown",
      planner: getDayName(date),
      status: "Not Started",
      assign_website: "",
      task_assign_no: "",
      other_tasks: "",
      task_updates: "",
      additional: "",
      note: "",
      total_pages_done: 0,
      created_at: new Date(),
      updated_at: new Date(),
      ...update,
    });
    message = "Task created successfully";
  } else {
    await tasks.updateOne({ user_id: userId, date }, { $set: update });
    message = "Task updated successfully";
  }

  // Persist assignment fields onto the user profile (for future-day templates).
  const assignments = pickAssignments(update);
  if (Object.keys(assignments).length) {
    await users.updateOne({ uid: userId }, { $set: assignments });
  }

  // Notify the user that they have new work.
  if (shouldNotify) {
    await notify(userId, assignmentMessage(date, update), {
      type: "assignment",
      link: "/dashboard",
    });
  }

  return NextResponse.json({ message });
});

/** Admin: delete a task by user_id + date. */
export const DELETE = handle(async (_request: NextRequest, ctx: Ctx) => {
  await requireAdmin();
  const { userId, date } = await ctx.params;

  const tasks = await tasksCollection();
  const result = await tasks.deleteOne({ user_id: userId, date });

  if (result.deletedCount === 0) {
    throw new HttpError(404, "Task not found");
  }
  return NextResponse.json({ message: "Task deleted" });
});
