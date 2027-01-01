import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { pushSubscriptions } from "../db/schema";
import type { Env, PublicUser } from "../env";
import { newId } from "../lib/crypto";
import { isPushConfigured, vapidKeys } from "../lib/push";
import { getSessionUser } from "../lib/session";
import { nowIso } from "../lib/time";

type AppEnv = { Bindings: Env; Variables: { user: PublicUser | null } };

export const pushRoutes = new Hono<AppEnv>();

// The public VAPID key the browser needs to create a subscription. No auth
// required; returns null when push is not configured so the UI can hide it.
pushRoutes.get("/vapid-public-key", (c) => {
  const keys = vapidKeys(c.env);
  return c.json({ key: keys?.publicKey ?? null });
});

pushRoutes.use("*", async (c, next) => {
  const user = await getSessionUser(c.env, c.req.raw);
  if (!user) {
    return c.json({ error: "Sign in to continue." }, 401);
  }
  c.set("user", user);
  await next();
});

pushRoutes.post("/subscribe", async (c) => {
  if (!isPushConfigured(c.env)) {
    return c.json({ error: "Push notifications are not available yet." }, 503);
  }
  const user = c.get("user")!;
  const body = (await c.req.json().catch(() => ({}))) as {
    endpoint?: unknown;
    keys?: { p256dh?: unknown; auth?: unknown };
  };
  const endpoint = typeof body.endpoint === "string" ? body.endpoint.trim() : "";
  const p256dh = typeof body.keys?.p256dh === "string" ? body.keys.p256dh.trim() : "";
  const auth = typeof body.keys?.auth === "string" ? body.keys.auth.trim() : "";
  if (!endpoint || !p256dh || !auth || !/^https:\/\//i.test(endpoint)) {
    return c.json({ error: "That subscription is missing its keys." }, 400);
  }

  const db = drizzle(c.env.DB);
  const timestamp = nowIso();
  const existing = await db
    .select()
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.endpoint, endpoint))
    .get();
  if (existing) {
    await db
      .update(pushSubscriptions)
      .set({ userId: user.id, p256dh, auth, userAgent: userAgent(c.req.raw), updatedAt: timestamp })
      .where(eq(pushSubscriptions.endpoint, endpoint));
  } else {
    await db.insert(pushSubscriptions).values({
      id: newId(),
      userId: user.id,
      endpoint,
      p256dh,
      auth,
      userAgent: userAgent(c.req.raw),
      createdAt: timestamp,
      updatedAt: timestamp,
    });
  }
  return c.json({ ok: true });
});

pushRoutes.post("/unsubscribe", async (c) => {
  const user = c.get("user")!;
  const body = (await c.req.json().catch(() => ({}))) as { endpoint?: unknown };
  const endpoint = typeof body.endpoint === "string" ? body.endpoint.trim() : "";
  if (!endpoint) {
    return c.json({ error: "No subscription to remove." }, 400);
  }
  const db = drizzle(c.env.DB);
  await db
    .delete(pushSubscriptions)
    .where(and(eq(pushSubscriptions.endpoint, endpoint), eq(pushSubscriptions.userId, user.id)));
  return c.json({ ok: true });
});

function userAgent(request: Request): string | null {
  const value = request.headers.get("user-agent");
  if (!value) return null;
  return value.slice(0, 255);
}
