import { NextResponse } from "next/server";
import { usersCollection } from "@/lib/mongodb";
import { createSession } from "@/lib/auth";
import type { Role } from "@/lib/types";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "").trim();

  if (!email || !password) {
    return NextResponse.json(
      { detail: "Email and password required" },
      { status: 400 },
    );
  }

  const users = await usersCollection();
  const user = await users.findOne({ email });

  // Plaintext comparison, kept for compatibility with the legacy data/admin view.
  if (!user || password !== (user.password ?? "")) {
    return NextResponse.json(
      { detail: "Invalid email or password" },
      { status: 401 },
    );
  }

  const role: Role = user.role === "admin" ? "admin" : "user";
  await createSession({
    uid: user.uid,
    email: user.email,
    role,
    name: user.name ?? "",
  });

  return NextResponse.json({
    uid: user.uid,
    email: user.email,
    role,
    name: user.name ?? "",
  });
}
