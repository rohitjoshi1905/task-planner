import { NextResponse } from "next/server";
import { handle, requireAdmin } from "@/lib/auth";
import { usersCollection } from "@/lib/mongodb";

/** Admin: list all non-admin users. */
export const GET = handle(async () => {
  await requireAdmin();
  const users = await usersCollection();
  const rows = await users
    .find({ role: { $ne: "admin" } }, { projection: { _id: 0 } })
    .toArray();
  return NextResponse.json(rows);
});
