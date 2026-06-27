import { NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { handle, HttpError, requireAdmin } from "@/lib/auth";
import { usersCollection } from "@/lib/mongodb";

/** Admin: create a new user (role "user"). */
export const POST = handle(async (request: NextRequest) => {
  await requireAdmin();
  const body = await request.json().catch(() => ({}));

  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "").trim();
  const name = String(body?.name ?? "").trim();

  if (!email || !password || !name) {
    throw new HttpError(400, "Missing fields");
  }

  const users = await usersCollection();
  if (await users.findOne({ email })) {
    throw new HttpError(400, "User with this email already exists");
  }

  const uid = randomUUID();
  await users.insertOne({
    uid,
    email,
    name,
    password, // plaintext, matches legacy behavior
    role: "user",
    created_at: new Date(),
    is_active: true,
  });

  return NextResponse.json({ message: "User created successfully", uid });
});
