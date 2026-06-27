import { NextResponse, type NextRequest } from "next/server";
import { handle, requireUser } from "@/lib/auth";
import { tasksCollection } from "@/lib/mongodb";
import { getTodayStr } from "@/lib/dates";

/** Most recent task strictly before ?before_date= (default today). */
export const GET = handle(async (request: NextRequest) => {
  const session = await requireUser();
  const target =
    request.nextUrl.searchParams.get("before_date") || getTodayStr();

  const tasks = await tasksCollection();
  const task = await tasks.findOne(
    { user_id: session.uid, date: { $lt: target } },
    { projection: { _id: 0 }, sort: { date: -1 } },
  );

  if (task) {
    return NextResponse.json({ exists: true, task });
  }
  return NextResponse.json({ exists: false, task: null });
});
