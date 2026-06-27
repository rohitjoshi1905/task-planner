import { NextResponse, type NextRequest } from "next/server";
import { handle, requireAdmin } from "@/lib/auth";
import { tasksCollection } from "@/lib/mongodb";
import type { Filter } from "mongodb";
import type { Task } from "@/lib/types";

/** Admin: all tasks, optionally filtered by ?date= and ?user= (uid). */
export const GET = handle(async (request: NextRequest) => {
  await requireAdmin();
  const sp = request.nextUrl.searchParams;
  const date = sp.get("date");
  const userUid = sp.get("user");
  const limit = Math.min(Number(sp.get("limit") ?? 100) || 100, 1000);

  const query: Filter<Task> = {};
  if (date) query.date = date;
  if (userUid) query.user_id = userUid;

  const tasks = await tasksCollection();
  const rows = await tasks
    .find(query, { projection: { _id: 0 } })
    .sort({ date: -1 })
    .limit(limit)
    .toArray();

  return NextResponse.json(rows);
});
