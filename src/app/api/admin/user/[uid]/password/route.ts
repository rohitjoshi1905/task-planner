import { NextResponse, type NextRequest } from "next/server";
import { handle, HttpError, requireAdmin } from "@/lib/auth";
import { usersCollection } from "@/lib/mongodb";

type Ctx = { params: Promise<{ uid: string }> };

/** Admin: reset a user's password. */
export const PUT = handle(async (request: NextRequest, ctx: Ctx) => {
  await requireAdmin();
  const { uid } = await ctx.params;
  const body = await request.json().catch(() => ({}));
  const newPassword = String(body?.password ?? "");

  if (!newPassword || newPassword.length < 6) {
    throw new HttpError(400, "Password must be at least 6 characters");
  }

  const users = await usersCollection();
  const result = await users.updateOne(
    { uid },
    { $set: { password: newPassword } },
  );

  if (result.matchedCount === 0) {
    throw new HttpError(404, "User not found");
  }
  return NextResponse.json({ message: "Password updated successfully" });
});
