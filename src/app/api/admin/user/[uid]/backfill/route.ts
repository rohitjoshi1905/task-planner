import { NextResponse, type NextRequest } from "next/server";
import { handle, HttpError, requireAdmin } from "@/lib/auth";
import { usersCollection } from "@/lib/mongodb";

type Ctx = { params: Promise<{ uid: string }> };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Admin: set the list of missed dates a user is allowed to backfill. */
export const PUT = handle(async (request: NextRequest, ctx: Ctx) => {
  await requireAdmin();
  const { uid } = await ctx.params;
  const body = await request.json().catch(() => ({}));

  const raw: unknown[] = Array.isArray(body?.dates) ? body.dates : [];
  const dates = Array.from(
    new Set(raw.map((d) => String(d)).filter((d) => DATE_RE.test(d))),
  ).sort();

  const users = await usersCollection();
  const result = await users.updateOne(
    { uid },
    { $set: { backfill_dates: dates } },
  );
  if (result.matchedCount === 0) throw new HttpError(404, "User not found");

  return NextResponse.json({ dates });
});
