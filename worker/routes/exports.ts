import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { attendance, events, players } from "../db/schema";
import type { Env, PublicUser } from "../env";
import { membershipCanManage } from "../lib/access";
import { toCsv } from "../lib/csv";
import { requireMember } from "../lib/member";
import { getSessionUser } from "../lib/session";
import { isEligibleSession } from "../lib/time";

type AppEnv = { Bindings: Env; Variables: { user: PublicUser | null } };

export const exportRoutes = new Hono<AppEnv>();

exportRoutes.use("*", async (c, next) => {
  const user = await getSessionUser(c.env, c.req.raw);
  if (!user) {
    return c.json({ error: "Sign in to continue." }, 401);
  }
  c.set("user", user);
  await next();
});

function csvResponse(filename: string, body: string) {
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

exportRoutes.get("/:teamId/export/roster.csv", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  const db = drizzle(c.env.DB);
  const rows = await db.select().from(players).where(eq(players.teamId, access.team.id));
  const canManage = membershipCanManage(access.membership);
  const csv = toCsv(
    canManage
      ? ["name", "jersey_number", "position", "email", "phone", "guardian_name", "guardian_email", "guardian_phone", "address", "notes"]
      : ["name", "jersey_number", "position", "notes"],
    rows.map((player) =>
      canManage
        ? [
            player.name,
            player.jerseyNumber,
            player.position,
            player.email,
            player.phone,
            player.guardianName,
            player.guardianEmail,
            player.guardianPhone,
            player.address,
            player.notes,
          ]
        : [player.name, player.jerseyNumber, player.position, player.notes],
    ),
  );
  return csvResponse(`${access.team.name.replaceAll(/[^a-z0-9]+/gi, "-").toLowerCase()}-roster.csv`, csv);
});

exportRoutes.get("/:teamId/export/attendance.csv", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can export attendance." }, 403);
  }
  const db = drizzle(c.env.DB);
  const rows = await db
    .select({
      playerName: players.name,
      jerseyNumber: players.jerseyNumber,
      eventTitle: events.title,
      startsAt: events.startsAt,
      eventStatus: events.status,
      status: attendance.status,
    })
    .from(attendance)
    .innerJoin(players, eq(players.id, attendance.playerId))
    .innerJoin(events, eq(events.id, attendance.eventId))
    .where(and(eq(attendance.teamId, access.team.id), eq(events.teamId, access.team.id)));
  const now = Date.now();
  // Keep future/cancelled marks in the file but flag them so they are never
  // mistaken for completed attendance. Completed rows sort first.
  function sessionState(row: (typeof rows)[number]): "completed" | "upcoming" | "cancelled" {
    if (row.eventStatus === "cancelled") return "cancelled";
    return isEligibleSession({ status: row.eventStatus, startsAt: row.startsAt }, now)
      ? "completed"
      : "upcoming";
  }
  rows.sort((a, b) => {
    const order = { completed: 0, upcoming: 1, cancelled: 2 } as const;
    const byState = order[sessionState(a)] - order[sessionState(b)];
    if (byState !== 0) return byState;
    return String(a.startsAt).localeCompare(String(b.startsAt));
  });
  const csv = toCsv(
    ["player", "jersey_number", "event", "starts_at", "session_state", "status"],
    rows.map((row) => [
      row.playerName,
      row.jerseyNumber,
      row.eventTitle,
      row.startsAt,
      sessionState(row),
      row.status,
    ]),
  );
  return csvResponse(
    `${access.team.name.replaceAll(/[^a-z0-9]+/gi, "-").toLowerCase()}-attendance.csv`,
    csv,
  );
});
