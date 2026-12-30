import { and, eq, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { calendarFeeds, events } from "../db/schema";
import type { Env, PublicUser } from "../env";
import { getTeam, membershipCanManage } from "../lib/access";
import { newId, randomToken, sha256Hex } from "../lib/crypto";
import { buildTeamCalendar } from "../lib/ical";
import { requireMember } from "../lib/member";
import { getSessionUser } from "../lib/session";
import { nowIso } from "../lib/time";

type AppEnv = { Bindings: Env; Variables: { user: PublicUser | null } };

export const calendarRoutes = new Hono<AppEnv>();
export const calendarFeedRoutes = new Hono<{ Bindings: Env }>();

function icsResponse(body: string, filename: string, download: boolean) {
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${filename}"`,
      "Cache-Control": "private, max-age=60",
    },
  });
}

function safeFilename(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `${slug || "team"}-schedule.ics`;
}

async function loadTeamEvents(env: Env, teamId: string) {
  const db = drizzle(env.DB);
  const rows = await db.select().from(events).where(eq(events.teamId, teamId));
  rows.sort((a, b) => String(a.startsAt).localeCompare(String(b.startsAt)));
  return rows;
}

function feedUrl(request: Request, token: string): string {
  const url = new URL(request.url);
  return `${url.origin}/api/calendar/${token}.ics`;
}

calendarRoutes.use("*", async (c, next) => {
  const user = await getSessionUser(c.env, c.req.raw);
  if (!user) {
    return c.json({ error: "Sign in to continue." }, 401);
  }
  c.set("user", user);
  await next();
});

calendarRoutes.get("/:teamId/calendar", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  const db = drizzle(c.env.DB);
  const active = await db
    .select()
    .from(calendarFeeds)
    .where(and(eq(calendarFeeds.teamId, access.team.id), isNull(calendarFeeds.revokedAt)))
    .get();
  return c.json({
    downloadPath: `/api/teams/${access.team.id}/calendar.ics`,
    subscribeActive: Boolean(active),
    subscribeCreatedAt: active?.createdAt ?? null,
    canManage: membershipCanManage(access.membership),
  });
});

calendarRoutes.get("/:teamId/calendar.ics", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  const rows = await loadTeamEvents(c.env, access.team.id);
  const body = buildTeamCalendar({
    teamName: access.team.name,
    events: rows.map((row) => ({
      id: row.id,
      title: row.title,
      startsAt: row.startsAt,
      endsAt: row.endsAt,
      location: row.location,
      notes: row.notes,
      status: row.status,
      updatedAt: row.updatedAt,
    })),
  });
  return icsResponse(body, safeFilename(access.team.name), true);
});

calendarRoutes.post("/:teamId/calendar/subscribe", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can create a calendar subscribe link." }, 403);
  }
  const db = drizzle(c.env.DB);
  const active = await db
    .select()
    .from(calendarFeeds)
    .where(and(eq(calendarFeeds.teamId, access.team.id), isNull(calendarFeeds.revokedAt)))
    .get();
  if (active) {
    return c.json({
      error: "A subscribe link is already active. Rotate it to issue a new URL.",
    }, 409);
  }
  const token = randomToken();
  const timestamp = nowIso();
  await db.insert(calendarFeeds).values({
    id: newId(),
    teamId: access.team.id,
    tokenHash: await sha256Hex(token),
    createdBy: access.user.id,
    revokedAt: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  return c.json(
    {
      subscribeUrl: feedUrl(c.req.raw, token),
      subscribeActive: true,
    },
    201,
  );
});

calendarRoutes.post("/:teamId/calendar/subscribe/rotate", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can rotate a calendar subscribe link." }, 403);
  }
  const db = drizzle(c.env.DB);
  const timestamp = nowIso();
  const active = await db
    .select()
    .from(calendarFeeds)
    .where(and(eq(calendarFeeds.teamId, access.team.id), isNull(calendarFeeds.revokedAt)));
  for (const row of active) {
    await db
      .update(calendarFeeds)
      .set({ revokedAt: timestamp, updatedAt: timestamp })
      .where(and(eq(calendarFeeds.id, row.id), eq(calendarFeeds.teamId, access.team.id)));
  }
  const token = randomToken();
  await db.insert(calendarFeeds).values({
    id: newId(),
    teamId: access.team.id,
    tokenHash: await sha256Hex(token),
    createdBy: access.user.id,
    revokedAt: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  return c.json({
    subscribeUrl: feedUrl(c.req.raw, token),
    subscribeActive: true,
  });
});

calendarRoutes.post("/:teamId/calendar/subscribe/revoke", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can revoke a calendar subscribe link." }, 403);
  }
  const db = drizzle(c.env.DB);
  const timestamp = nowIso();
  const active = await db
    .select()
    .from(calendarFeeds)
    .where(and(eq(calendarFeeds.teamId, access.team.id), isNull(calendarFeeds.revokedAt)));
  for (const row of active) {
    await db
      .update(calendarFeeds)
      .set({ revokedAt: timestamp, updatedAt: timestamp })
      .where(and(eq(calendarFeeds.id, row.id), eq(calendarFeeds.teamId, access.team.id)));
  }
  return c.json({ subscribeActive: false });
});

calendarFeedRoutes.get("/:tokenFile", async (c) => {
  const raw = c.req.param("tokenFile");
  const token = raw.endsWith(".ics") ? raw.slice(0, -4) : raw;
  if (!/^[0-9a-f]{64}$/.test(token)) {
    return c.json({ error: "Calendar feed not found." }, 404);
  }
  const db = drizzle(c.env.DB);
  const tokenHash = await sha256Hex(token);
  const feed = await db
    .select()
    .from(calendarFeeds)
    .where(and(eq(calendarFeeds.tokenHash, tokenHash), isNull(calendarFeeds.revokedAt)))
    .get();
  if (!feed) {
    return c.json({ error: "Calendar feed not found." }, 404);
  }
  const team = await getTeam(c.env, feed.teamId);
  if (!team) {
    return c.json({ error: "Calendar feed not found." }, 404);
  }
  const rows = await loadTeamEvents(c.env, team.id);
  const body = buildTeamCalendar({
    teamName: team.name,
    events: rows.map((row) => ({
      id: row.id,
      title: row.title,
      startsAt: row.startsAt,
      endsAt: row.endsAt,
      location: row.location,
      notes: row.notes,
      status: row.status,
      updatedAt: row.updatedAt,
    })),
  });
  return icsResponse(body, safeFilename(team.name), false);
});
