import "server-only";

import { cookies } from "next/headers";

import {
  signSession,
  verifySessionToken,
  type SessionPayload,
} from "./jwt";

export const SESSION_COOKIE = "cm_session";
const SESSION_DAYS = 7;

export async function createSession(payload: SessionPayload): Promise<void> {
  const token = await signSession(payload);
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  });
}

export async function getSession(): Promise<SessionPayload | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return verifySessionToken(token);
}

export async function deleteSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}
