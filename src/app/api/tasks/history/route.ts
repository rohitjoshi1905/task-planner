import { NextResponse, type NextRequest } from "next/server";
import { handle, requireUser } from "@/lib/auth";
import { tasksCollection } from "@/lib/mongodb";

/** Current user's task history, newest first. */
export const GET = handle(async (request: NextRequest) => {
  const session = await requireUser();

  const raw = Number(request.nextUrl.searchParams.get("limit") ?? 30);
  const limit = Math.min(Math.max(Number.isFinite(raw) ? raw : 30, 1), 100);

  const tasks = await tasksCollection();
  const rows = await tasks
    .find({ user_id: session.uid }, { projection: { _id: 0 } })
    .sort({ date: -1 })
    .limit(limit)
    .toArray();

  return NextResponse.json(rows);
});
