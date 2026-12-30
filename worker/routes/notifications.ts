import { and, desc, eq, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { notifications } from "../db/schema";
import type { Env, PublicUser } from "../env";
import { getSessionUser } from "../lib/session";
import { nowIso } from "../lib/time";

type AppEnv = { Bindings: Env; Variables: { user: PublicUser | null } };

export const notificationRoutes = new Hono<AppEnv>();

notificationRoutes.use("*", async (c, next) => {
  const user = await getSessionUser(c.env, c.req.raw);
  if (!user) {
    return c.json({ error: "Sign in to continue." }, 401);
  }
  c.set("user", user);
  await next();
});

notificationRoutes.get("/", async (c) => {
  const user = c.get("user")!;
  const db = drizzle(c.env.DB);
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, user.id))
    .orderBy(desc(notifications.createdAt))
    .limit(50);
  const unread = rows.filter((row) => !row.readAt).length;
  return c.json({
    unread,
    notifications: rows.map((row) => ({
      id: row.id,
      teamId: row.teamId,
      kind: row.kind,
      title: row.title,
      body: row.body,
      href: row.href,
      readAt: row.readAt,
      emailSent: Boolean(row.emailSent),
      createdAt: row.createdAt,
    })),
  });
});

notificationRoutes.post("/read-all", async (c) => {
  const user = c.get("user")!;
  const db = drizzle(c.env.DB);
  const timestamp = nowIso();
  await db
    .update(notifications)
    .set({ readAt: timestamp, updatedAt: timestamp })
    .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
  return c.json({ ok: true });
});

notificationRoutes.post("/:id/read", async (c) => {
  const user = c.get("user")!;
  const db = drizzle(c.env.DB);
  const row = await db
    .select()
    .from(notifications)
    .where(and(eq(notifications.id, c.req.param("id")), eq(notifications.userId, user.id)))
    .get();
  if (!row) {
    return c.json({ error: "Notice not found." }, 404);
  }
  const timestamp = nowIso();
  if (!row.readAt) {
    await db
      .update(notifications)
      .set({ readAt: timestamp, updatedAt: timestamp })
      .where(eq(notifications.id, row.id));
  }
  return c.json({ ok: true });
});
