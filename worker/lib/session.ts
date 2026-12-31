import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { sessions, users } from "../db/schema";
import type { Env, PublicUser } from "../env";
import { SESSION_COOKIE, readCookie } from "./cookies";
import { newId, randomToken, sha256Hex } from "./crypto";
import { addMs, isExpired, nowIso } from "./time";

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;

export async function createSession(env: Env, userId: string): Promise<string> {
  const db = drizzle(env.DB);
  const token = randomToken();
  const tokenHash = await sha256Hex(token);
  const timestamp = nowIso();
  const expiresAt = addMs(SESSION_TTL_MS);
  const id = newId();
  await db.insert(sessions).values({
    id,
    userId,
    tokenHash,
    expiresAt,
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  await env.SESSIONS.put(`session:${tokenHash}`, userId, {
    expirationTtl: 60 * 60 * 24 * 30,
  });
  return token;
}

export async function destroySession(env: Env, request: Request): Promise<void> {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token) {
    return;
  }
  const tokenHash = await sha256Hex(token);
  const db = drizzle(env.DB);
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
  await env.SESSIONS.delete(`session:${tokenHash}`);
}

export async function getSessionUser(env: Env, request: Request): Promise<PublicUser | null> {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token) {
    return null;
  }
  const tokenHash = await sha256Hex(token);
  const db = drizzle(env.DB);
  const row = await db
    .select({
      sessionId: sessions.id,
      expiresAt: sessions.expiresAt,
      id: users.id,
      email: users.email,
      name: users.name,
      emailVerifiedAt: users.emailVerifiedAt,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.tokenHash, tokenHash))
    .get();

  if (!row) {
    return null;
  }
  if (isExpired(row.expiresAt)) {
    await db.delete(sessions).where(eq(sessions.id, row.sessionId));
    await env.SESSIONS.delete(`session:${tokenHash}`);
    return null;
  }
  if (!row.emailVerifiedAt) {
    return null;
  }
  return { id: row.id, email: row.email, name: row.name };
}

export async function requireUser(env: Env, request: Request): Promise<PublicUser | null> {
  return getSessionUser(env, request);
}

export async function findUserByEmail(env: Env, email: string) {
  const db = drizzle(env.DB);
  return db.select().from(users).where(eq(users.email, email)).get();
}
