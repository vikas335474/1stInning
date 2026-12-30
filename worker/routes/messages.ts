import { and, desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { eventComments, events, messages, users } from "../db/schema";
import type { Env, PublicUser } from "../env";
import { membershipCanManage } from "../lib/access";
import { newId } from "../lib/crypto";
import { requireMember } from "../lib/member";
import { notifyTeam } from "../lib/notify";
import { getSessionUser } from "../lib/session";
import { nowIso } from "../lib/time";
import { optionalString, readJson, requiredString } from "../lib/validate";

type AppEnv = { Bindings: Env; Variables: { user: PublicUser | null } };

export const messageRoutes = new Hono<AppEnv>();

messageRoutes.use("*", async (c, next) => {
  const user = await getSessionUser(c.env, c.req.raw);
  if (!user) {
    return c.json({ error: "Sign in to continue." }, 401);
  }
  c.set("user", user);
  await next();
});

async function loadEvent(env: Env, teamId: string, eventId: string) {
  const db = drizzle(env.DB);
  return db
    .select()
    .from(events)
    .where(and(eq(events.id, eventId), eq(events.teamId, teamId)))
    .get();
}

messageRoutes.get("/:teamId/announcements", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  const db = drizzle(c.env.DB);
  const rows = await db
    .select({
      id: messages.id,
      title: messages.title,
      body: messages.body,
      authorId: messages.authorId,
      authorName: users.name,
      createdAt: messages.createdAt,
      updatedAt: messages.updatedAt,
    })
    .from(messages)
    .leftJoin(users, eq(users.id, messages.authorId))
    .where(and(eq(messages.teamId, access.team.id), eq(messages.kind, "announcement")))
    .orderBy(desc(messages.createdAt));
  return c.json({
    announcements: rows.map((row) => ({
      id: row.id,
      title: row.title,
      body: row.body,
      authorId: row.authorId,
      authorName: row.authorName ?? "Team",
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    })),
    canPost: membershipCanManage(access.membership),
  });
});

messageRoutes.post("/:teamId/announcements", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can post announcements." }, 403);
  }
  const body = await readJson(c.req.raw);
  const title = optionalString(body.title, 80);
  const text = requiredString(body.body, 2000);
  if (!text) {
    return c.json({ error: "Write an announcement before posting." }, 400);
  }
  const timestamp = nowIso();
  const row = {
    id: newId(),
    teamId: access.team.id,
    authorId: access.user.id,
    kind: "announcement",
    title,
    body: text,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  const db = drizzle(c.env.DB);
  await db.insert(messages).values(row);
  await notifyTeam(c.env, {
    teamId: access.team.id,
    kind: "announcement",
    title: title || `${access.team.name} announcement`,
    body: text,
    href: `/teams/${access.team.id}/messages`,
    exceptUserId: access.user.id,
  });
  return c.json(
    {
      announcement: {
        id: row.id,
        title: row.title,
        body: row.body,
        authorId: row.authorId,
        authorName: access.user.name,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      },
    },
    201,
  );
});

messageRoutes.get("/:teamId/events/:eventId/comments", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  const event = await loadEvent(c.env, access.team.id, c.req.param("eventId"));
  if (!event) {
    return c.json({ error: "Event not found." }, 404);
  }
  const db = drizzle(c.env.DB);
  const rows = await db
    .select({
      id: eventComments.id,
      body: eventComments.body,
      authorId: eventComments.authorId,
      authorName: users.name,
      createdAt: eventComments.createdAt,
      updatedAt: eventComments.updatedAt,
    })
    .from(eventComments)
    .innerJoin(users, eq(users.id, eventComments.authorId))
    .where(and(eq(eventComments.teamId, access.team.id), eq(eventComments.eventId, event.id)))
    .orderBy(eventComments.createdAt);
  return c.json({
    comments: rows.map((row) => ({
      id: row.id,
      body: row.body,
      authorId: row.authorId,
      authorName: row.authorName,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    })),
  });
});

messageRoutes.post("/:teamId/events/:eventId/comments", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  const event = await loadEvent(c.env, access.team.id, c.req.param("eventId"));
  if (!event) {
    return c.json({ error: "Event not found." }, 404);
  }
  const body = await readJson(c.req.raw);
  const text = requiredString(body.body, 1000);
  if (!text) {
    return c.json({ error: "Write a comment before posting." }, 400);
  }
  const timestamp = nowIso();
  const row = {
    id: newId(),
    teamId: access.team.id,
    eventId: event.id,
    authorId: access.user.id,
    body: text,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  const db = drizzle(c.env.DB);
  await db.insert(eventComments).values(row);
  return c.json(
    {
      comment: {
        id: row.id,
        body: row.body,
        authorId: row.authorId,
        authorName: access.user.name,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      },
    },
    201,
  );
});
