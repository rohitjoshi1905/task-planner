import { NextResponse, type NextRequest } from "next/server";
import { handle, HttpError, requireAdmin } from "@/lib/auth";
import { usersCollection } from "@/lib/mongodb";

type Ctx = { params: Promise<{ uid: string }> };

/** Admin: delete a user. */
export const DELETE = handle(async (_request: NextRequest, ctx: Ctx) => {
  await requireAdmin();
  const { uid } = await ctx.params;

  const users = await usersCollection();
  const result = await users.deleteOne({ uid });

  if (result.deletedCount === 0) {
    throw new HttpError(404, "User not found");
  }
  return NextResponse.json({ message: "User deleted successfully" });
});
