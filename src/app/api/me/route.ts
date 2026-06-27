import { NextResponse } from "next/server";
import { handle, requireUser } from "@/lib/auth";

export const GET = handle(async () => {
  const session = await requireUser();
  return NextResponse.json({
    uid: session.uid,
    email: session.email,
    role: session.role,
    name: session.name,
  });
});
