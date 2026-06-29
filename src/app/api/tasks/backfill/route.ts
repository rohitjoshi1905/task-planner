import { NextResponse } from "next/server";
import { handle, requireUser } from "@/lib/auth";
import { usersCollection } from "@/lib/mongodb";

/** Current user's admin-granted missed dates that they may fill. */
export const GET = handle(async () => {
  const session = await requireUser();
  const users = await usersCollection();
  const u = await users.findOne(
    { uid: session.uid },
    { projection: { backfill_dates: 1 } },
  );
  return NextResponse.json({ dates: u?.backfill_dates ?? [] });
});
