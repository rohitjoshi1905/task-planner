import "server-only";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  decryptSession,
  encryptSession,
} from "./session";
import type { SessionUser } from "./types";

/** Sets the session cookie. Call from a route handler / server action. */
export async function createSession(user: SessionUser): Promise<void> {
  const token = await encryptSession(user);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

/** Clears the session cookie. */
export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

/** Reads + verifies the session cookie. Returns null if missing/invalid. */
export async function getSession(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return decryptSession(token);
}

// --- Route handler guards -------------------------------------------------

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Throws HttpError(401) if not logged in. */
export async function requireUser(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) throw new HttpError(401, "Invalid authentication credentials");
  if (session.role !== "user" && session.role !== "admin") {
    throw new HttpError(403, "Insufficient permissions");
  }
  return session;
}

/** Throws HttpError(403) if not an admin. */
export async function requireAdmin(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) throw new HttpError(401, "Invalid authentication credentials");
  if (session.role !== "admin") {
    throw new HttpError(403, "Admin privileges required");
  }
  return session;
}

/** Wraps a route handler, converting HttpError into a JSON error response. */
export function handle<T extends unknown[]>(
  fn: (...args: T) => Promise<NextResponse | Response>,
) {
  return async (...args: T): Promise<NextResponse | Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof HttpError) {
        return NextResponse.json({ detail: err.message }, { status: err.status });
      }
      console.error("Unhandled route error:", err);
      return NextResponse.json(
        { detail: "Internal server error" },
        { status: 500 },
      );
    }
  };
}
