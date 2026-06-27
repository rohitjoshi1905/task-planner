import { NextResponse, type NextRequest } from "next/server";
import { handle, requireUser } from "@/lib/auth";
import { tasksCollection, usersCollection } from "@/lib/mongodb";
import { getTodayStr } from "@/lib/dates";

/** Current user's task for today (or ?date=YYYY-MM-DD). */
export const GET = handle(async (request: NextRequest) => {
  const session = await requireUser();
  const date =
    request.nextUrl.searchParams.get("date") || getTodayStr();

  const tasks = await tasksCollection();
  const task = await tasks.findOne(
    { user_id: session.uid, date },
    { projection: { _id: 0 } },
  );

  if (task) {
    return NextResponse.json({ exists: true, task });
  }

  // No task yet -> build a template from the user's persistent assignments.
  const users = await usersCollection();
  const userDoc = await users.findOne(
    { uid: session.uid },
    { projection: { _id: 0 } },
  );

  const defaultTask = userDoc
    ? {
        date,
        assign_website: userDoc.assign_website ?? "",
        task_assign_no: userDoc.task_assign_no ?? "",
        other_tasks: userDoc.other_tasks ?? "",
        status: "Not Started",
        total_pages_done: 0,
      }
    : null;

  return NextResponse.json({ exists: false, task: defaultTask });
});
