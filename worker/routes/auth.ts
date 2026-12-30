import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { magicLinks, users } from "../db/schema";
import type { Env, PublicUser } from "../env";
import { clearSessionCookie, cookieSecure, sessionCookie } from "../lib/cookies";
import { hashPassword, newId, randomToken, sha256Hex, verifyPassword } from "../lib/crypto";
import { isLoopbackRequest, sendEmail } from "../lib/email";
import { allowAuthAttempt } from "../lib/rate-limit";
import {
  createSession,
  destroySession,
  findUserByEmail,
  getSessionUser,
} from "../lib/session";
import { addMs, isExpired, nowIso } from "../lib/time";
import { normalizeEmail, passwordOk, readJson, requiredString } from "../lib/validate";

type AppEnv = { Bindings: Env; Variables: { user: PublicUser | null } };

export const authRoutes = new Hono<AppEnv>();

function publicUser(user: { id: string; email: string; name: string }): PublicUser {
  return { id: user.id, email: user.email, name: user.name };
}

authRoutes.get("/me", async (c) => {
  const user = await getSessionUser(c.env, c.req.raw);
  return c.json({ user });
});

authRoutes.post("/signup", async (c) => {
  if (!(await allowAuthAttempt(c.env, c.req.raw, "signup", 8))) {
    return c.json({ error: "Too many sign-up attempts. Try again in a few minutes." }, 429);
  }
  const body = await readJson(c.req.raw);
  const email = normalizeEmail(body.email);
  const name = requiredString(body.name, 80);
  const password = body.password;
  if (!email || !name || !passwordOk(password)) {
    return c.json({ error: "Enter a name, a valid email, and a password of at least 8 characters." }, 400);
  }
  const existing = await findUserByEmail(c.env, email);
  if (existing) {
    return c.json({ error: "An account with that email already exists. Sign in instead." }, 409);
  }
  const db = drizzle(c.env.DB);
  const timestamp = nowIso();
  const user = {
    id: newId(),
    email,
    name,
    passwordHash: await hashPassword(password),
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  await db.insert(users).values(user);
  const token = await createSession(c.env, user.id);
  c.header("Set-Cookie", sessionCookie(token, cookieSecure(c.req.raw)));
  return c.json({ user: publicUser(user) }, 201);
});

authRoutes.post("/signin", async (c) => {
  if (!(await allowAuthAttempt(c.env, c.req.raw, "signin", 12))) {
    return c.json({ error: "Too many sign-in attempts. Try again in a few minutes." }, 429);
  }
  const body = await readJson(c.req.raw);
  const email = normalizeEmail(body.email);
  const password = body.password;
  if (!email || typeof password !== "string") {
    return c.json({ error: "Enter your email and password." }, 400);
  }
  const user = await findUserByEmail(c.env, email);
  if (!user?.passwordHash || !(await verifyPassword(password, user.passwordHash))) {
    return c.json({ error: "Email or password is incorrect." }, 401);
  }
  const token = await createSession(c.env, user.id);
  c.header("Set-Cookie", sessionCookie(token, cookieSecure(c.req.raw)));
  return c.json({ user: publicUser(user) });
});

authRoutes.post("/signout", async (c) => {
  await destroySession(c.env, c.req.raw);
  c.header("Set-Cookie", clearSessionCookie(cookieSecure(c.req.raw)));
  return c.json({ ok: true });
});

authRoutes.post("/magic-link", async (c) => {
  if (!(await allowAuthAttempt(c.env, c.req.raw, "magic-link", 6))) {
    return c.json({ error: "Too many magic-link requests. Try again in a few minutes." }, 429);
  }
  const body = await readJson(c.req.raw);
  const email = normalizeEmail(body.email);
  if (!email) {
    return c.json({ error: "Enter a valid email address." }, 400);
  }
  const token = randomToken();
  const timestamp = nowIso();
  const db = drizzle(c.env.DB);
  await db.insert(magicLinks).values({
    id: newId(),
    email,
    tokenHash: await sha256Hex(token),
    expiresAt: addMs(1000 * 60 * 20),
    consumedAt: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  const origin = new URL(c.req.url).origin;
  const magicUrl = `${origin}/magic?token=${token}`;
  const sent = await sendEmail(c.env, {
    to: email,
    subject: "Your 1stInning sign-in link",
    text: `Use this link to sign in to 1stInning. It expires in 20 minutes.\n\n${magicUrl}`,
  });
  if (!sent && isLoopbackRequest(c.req.raw)) {
    console.log(`[1stInning] Magic link for ${email}: ${magicUrl}`);
  }
  return c.json({
    ok: true,
    delivered: sent,
    message: sent
      ? "Check your email for a sign-in link."
      : "If email cannot be sent, the sign-in link is printed in the local server log. You can also sign in with a password.",
  });
});

authRoutes.post("/magic-link/consume", async (c) => {
  const body = await readJson(c.req.raw);
  const token = typeof body.token === "string" ? body.token.trim() : "";
  if (!token) {
    return c.json({ error: "This sign-in link is missing a token." }, 400);
  }
  const db = drizzle(c.env.DB);
  const tokenHash = await sha256Hex(token);
  const link = await db.select().from(magicLinks).where(eq(magicLinks.tokenHash, tokenHash)).get();
  if (!link || link.consumedAt || isExpired(link.expiresAt)) {
    return c.json({ error: "This sign-in link is invalid or has expired. Request a new one." }, 400);
  }
  const timestamp = nowIso();
  await db
    .update(magicLinks)
    .set({ consumedAt: timestamp, updatedAt: timestamp })
    .where(eq(magicLinks.id, link.id));

  let user = await findUserByEmail(c.env, link.email);
  if (!user) {
    const created = {
      id: newId(),
      email: link.email,
      name: link.email.split("@")[0] || "Coach",
      passwordHash: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    await db.insert(users).values(created);
    user = created;
  }
  const sessionToken = await createSession(c.env, user.id);
  c.header("Set-Cookie", sessionCookie(sessionToken, cookieSecure(c.req.raw)));
  return c.json({ user: publicUser(user) });
});
