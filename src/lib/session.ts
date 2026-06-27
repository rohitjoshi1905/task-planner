import { SignJWT, jwtVerify } from "jose";
import type { SessionUser } from "./types";

/**
 * Pure JWT sign/verify helpers. No `next/headers` or `server-only` import here
 * so this module is safe to use from the Edge runtime (proxy.ts) as well as
 * Node route handlers / server components.
 */

export const SESSION_COOKIE = "session";
export const SESSION_MAX_AGE = 60 * 60 * 24; // 24h, matches the legacy backend

function getKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not set");
  return new TextEncoder().encode(secret);
}

export async function encryptSession(user: SessionUser): Promise<string> {
  return new SignJWT({ ...user })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(getKey());
}

export async function decryptSession(
  token: string | undefined,
): Promise<SessionUser | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getKey(), {
      algorithms: ["HS256"],
    });
    if (!payload.uid || !payload.email || !payload.role) return null;
    return {
      uid: String(payload.uid),
      email: String(payload.email),
      role: payload.role === "admin" ? "admin" : "user",
      name: String(payload.name ?? ""),
    };
  } catch {
    return null;
  }
}
