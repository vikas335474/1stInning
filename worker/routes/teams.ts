import { and, count, eq, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { readSiteSettings, recordAdminEvent } from "../lib/site";
import { isSportId, sportDisplayName, sportLabels } from "../../shared/sports";
import { eventTypeLabel, isRsvpStatus } from "../../shared/events";
import { attendance, events, players, rsvps, teamMembers, teams } from "../db/schema";
import type { Env, PublicUser } from "../env";
import { getMembership, getTeam, membershipCanManage } from "../lib/access";
import { newId } from "../lib/crypto";
import { getSessionUser } from "../lib/session";
import { hasStarted, isEligibleSession, nowIso } from "../lib/time";
import { setAccountMetric, setTeamMetric } from "../lib/usage";
import { optionalString, readJson, requiredString } from "../lib/validate";

type AppEnv = { Bindings: Env; Variables: { user: PublicUser | null } };

export const teamRoutes = new Hono<AppEnv>();

teamRoutes.use("*", async (c, next) => {
  const user = await getSessionUser(c.env, c.req.raw);
  if (!user) {
    return c.json({ error: "Sign in to continue." }, 401);
  }
  c.set("user", user);
  await next();
});

function serializeTeam(
  team: typeof teams.$inferSelect,
  role: string,
) {
  return {
    id: team.id,
    name: team.name,
    sport: team.sport,
    customSport: team.customSport,
    sportName: sportDisplayName(team.sport, team.customSport),
    ageGroup: team.ageGroup,
    season: team.season,
    ownerId: team.ownerId,
    plan: team.plan,
    suspendedAt: team.suspendedAt,
    archivedAt: team.archivedAt,
    role,
    labels: sportLabels(team.sport),
    createdAt: team.createdAt,
    updatedAt: team.updatedAt,
  };
}

// Owned teams that still count toward the free allowance: archived teams are
// kept (with their history) but do not use a slot.
async function activeOwnedCount(env: Env, userId: string): Promise<number> {
  const db = drizzle(env.DB);
  const owned = await db
    .select({ value: count() })
    .from(teams)
    .where(and(eq(teams.ownerId, userId), isNull(teams.archivedAt)))
    .get();
  return owned?.value ?? 0;
}

teamRoutes.get("/", async (c) => {
  const user = c.get("user")!;
  const db = drizzle(c.env.DB);
  const rows = await db
    .select({
      team: teams,
      role: teamMembers.role,
    })
    .from(teamMembers)
    .innerJoin(teams, eq(teams.id, teamMembers.teamId))
    .where(and(eq(teamMembers.userId, user.id), eq(teamMembers.status, "active")));

  const ownedActive = await activeOwnedCount(c.env, user.id);
  const settings = await readSiteSettings(c.env);

  return c.json({
    teams: rows.map((row) => serializeTeam(row.team, row.role)),
    usage: {
      ownedTeams: ownedActive,
      freeTeamLimit: settings.freeTeamLimit,
    },
  });
});

teamRoutes.post("/", async (c) => {
  const user = c.get("user")!;
  const body = await readJson(c.req.raw);
  const name = requiredString(body.name, 80);
  const sport = typeof body.sport === "string" ? body.sport : "";
  const customSport = optionalString(body.customSport, 80);
  const ageGroup = requiredString(body.ageGroup, 40);
  const season = requiredString(body.season, 40);
  if (!name || !ageGroup || !season || !isSportId(sport)) {
    return c.json({ error: "Enter a team name, sport, age group, and season." }, 400);
  }
  if (sport === "custom" && !customSport) {
    return c.json({ error: "Name the custom sport." }, 400);
  }

  const settings = await readSiteSettings(c.env);
  if (!settings.teamCreationEnabled) {
    return c.json({ error: "New teams are paused by the site owner. Try again later." }, 403);
  }

  const db = drizzle(c.env.DB);
  const ownedCount = await activeOwnedCount(c.env, user.id);
  if (ownedCount >= settings.freeTeamLimit) {
    return c.json(
      {
        error: `Free accounts can own up to ${settings.freeTeamLimit} teams. You already have ${ownedCount}.`,
        code: "TEAM_LIMIT",
        usage: { ownedTeams: ownedCount, freeTeamLimit: settings.freeTeamLimit },
      },
      403,
    );
  }

  const timestamp = nowIso();
  const teamId = newId();
  await db.insert(teams).values({
    id: teamId,
    name,
    sport,
    customSport: sport === "custom" ? customSport : null,
    ageGroup,
    season,
    ownerId: user.id,
    plan: "free",
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  await db.insert(teamMembers).values({
    id: newId(),
    teamId,
    userId: user.id,
    role: "owner",
    status: "active",
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  await setAccountMetric(c.env, user.id, "teams_owned", ownedCount + 1);
  await setTeamMetric(c.env, teamId, "roster_players", 0);
  await recordAdminEvent(c.env, "team_created", `${name} was created.`);

  const team = await getTeam(c.env, teamId);
  return c.json({ team: serializeTeam(team!, "owner") }, 201);
});

teamRoutes.get("/:teamId", async (c) => {
  const user = c.get("user")!;
  const teamId = c.req.param("teamId");
  const membership = await getMembership(c.env, teamId, user.id);
  const team = await getTeam(c.env, teamId);
  if (!team || !membership) {
    return c.json({ error: "Team not found." }, 404);
  }
  return c.json({
    team: serializeTeam(team, membership.role),
    canManage: membershipCanManage(membership),
  });
});

teamRoutes.post("/:teamId/archive", async (c) => {
  const user = c.get("user")!;
  const teamId = c.req.param("teamId");
  const membership = await getMembership(c.env, teamId, user.id);
  const team = await getTeam(c.env, teamId);
  if (!team || !membership) {
    return c.json({ error: "Team not found." }, 404);
  }
  if (team.ownerId !== user.id) {
    return c.json({ error: "Only the team owner can archive this team." }, 403);
  }
  const db = drizzle(c.env.DB);
  const body = await readJson(c.req.raw).catch(() => ({}) as Record<string, unknown>);
  const archive = body.archived !== false;
  const timestamp = nowIso();
  await db
    .update(teams)
    .set({ archivedAt: archive ? timestamp : null, updatedAt: timestamp })
    .where(eq(teams.id, teamId));
  await setAccountMetric(c.env, user.id, "teams_owned", await activeOwnedCount(c.env, user.id));
  await recordAdminEvent(
    c.env,
    archive ? "team_archived" : "team_unarchived",
    `${team.name} was ${archive ? "archived" : "restored"}.`,
  );
  const updated = await getTeam(c.env, teamId);
  return c.json({ team: serializeTeam(updated!, membership.role) });
});

// Season rollover: start a fresh team for a new season, carry the roster over
// (names and contact details only, not the old schedule, RSVPs, or attendance),
// and archive the current team so its history stays readable without using a
// free-team slot.
teamRoutes.post("/:teamId/rollover", async (c) => {
  const user = c.get("user")!;
  const teamId = c.req.param("teamId");
  const membership = await getMembership(c.env, teamId, user.id);
  const team = await getTeam(c.env, teamId);
  if (!team || !membership) {
    return c.json({ error: "Team not found." }, 404);
  }
  if (team.ownerId !== user.id) {
    return c.json({ error: "Only the team owner can roll a team over to a new season." }, 403);
  }
  const body = await readJson(c.req.raw);
  const season = requiredString(body.season, 40);
  if (!season) {
    return c.json({ error: "Enter the new season, such as 2027 or Spring 2027." }, 400);
  }
  const archiveCurrent = body.archiveCurrent !== false;

  const settings = await readSiteSettings(c.env);
  // The new team uses a slot. Archiving the current one first frees its slot,
  // so a rollover does not hit the cap for a coach already at the limit.
  const ownedAfterArchive = (await activeOwnedCount(c.env, user.id)) - (archiveCurrent ? 1 : 0);
  if (ownedAfterArchive >= settings.freeTeamLimit) {
    return c.json(
      {
        error: `Free accounts can own up to ${settings.freeTeamLimit} active teams. Archive a team first, or archive this one as part of the rollover.`,
        code: "TEAM_LIMIT",
      },
      403,
    );
  }

  const db = drizzle(c.env.DB);
  const timestamp = nowIso();
  const newTeamId = newId();
  await db.insert(teams).values({
    id: newTeamId,
    name: team.name,
    sport: team.sport,
    customSport: team.customSport,
    ageGroup: team.ageGroup,
    season,
    ownerId: user.id,
    plan: "free",
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  await db.insert(teamMembers).values({
    id: newId(),
    teamId: newTeamId,
    userId: user.id,
    role: "owner",
    status: "active",
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  const roster = await db.select().from(players).where(eq(players.teamId, teamId));
  for (const player of roster) {
    await db.insert(players).values({
      id: newId(),
      teamId: newTeamId,
      name: player.name,
      jerseyNumber: player.jerseyNumber,
      position: player.position,
      notes: player.notes,
      email: player.email,
      phone: player.phone,
      address: player.address,
      guardianName: player.guardianName,
      guardianEmail: player.guardianEmail,
      guardianPhone: player.guardianPhone,
      photoData: null,
      photoType: null,
      userId: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    });
  }
  if (archiveCurrent) {
    await db
      .update(teams)
      .set({ archivedAt: timestamp, updatedAt: timestamp })
      .where(eq(teams.id, teamId));
  }
  await setTeamMetric(c.env, newTeamId, "roster_players", roster.length);
  await setAccountMetric(c.env, user.id, "teams_owned", await activeOwnedCount(c.env, user.id));
  await recordAdminEvent(
    c.env,
    "team_rollover",
    `${team.name} rolled over to season ${season}${archiveCurrent ? " and the previous season was archived" : ""}.`,
  );
  const created = await getTeam(c.env, newTeamId);
  return c.json(
    { team: serializeTeam(created!, "owner"), rosterCopied: roster.length, archivedPrevious: archiveCurrent },
    201,
  );
});

// A useful landing for the team home: the next session with one direct action,
// past registers that still need attendance, and the next setup step for a new
// team. `generatedAt` is the "as of" time the page shows so stale data is
// obvious.
teamRoutes.get("/:teamId/home", async (c) => {
  const user = c.get("user")!;
  const teamId = c.req.param("teamId");
  const membership = await getMembership(c.env, teamId, user.id);
  const team = await getTeam(c.env, teamId);
  if (!team || !membership) {
    return c.json({ error: "Team not found." }, 404);
  }
  const canManage = membershipCanManage(membership);
  const db = drizzle(c.env.DB);
  const now = Date.now();
  const roster = await db.select().from(players).where(eq(players.teamId, teamId));
  const allEvents = await db.select().from(events).where(eq(events.teamId, teamId));
  const liveEvents = allEvents.filter((event) => event.status !== "cancelled");

  const upcoming = liveEvents
    .filter((event) => !hasStarted(event.startsAt, now))
    .sort((a, b) => String(a.startsAt).localeCompare(String(b.startsAt)));
  const nextEvent = upcoming[0] ?? null;

  let nextSession = null;
  if (nextEvent) {
    const eventRsvps = await db.select().from(rsvps).where(eq(rsvps.eventId, nextEvent.id));
    let playersYes = 0;
    const answeredPlayers = new Set<string>();
    for (const row of eventRsvps) {
      if (!row.status || !isRsvpStatus(row.status)) continue;
      if (row.respondentKey?.startsWith("player:") && row.playerId) {
        answeredPlayers.add(row.playerId);
        if (row.status === "yes") playersYes += 1;
      }
    }
    nextSession = {
      id: nextEvent.id,
      title: nextEvent.title,
      typeLabel: eventTypeLabel(nextEvent.type ?? "", team.sport),
      startsAt: nextEvent.startsAt,
      endsAt: nextEvent.endsAt,
      location: nextEvent.location,
      rosterSize: roster.length,
      playersYes,
      playersNoReply: Math.max(roster.length - answeredPlayers.size, 0),
    };
  }

  // Past registers needing review: eligible (started, not cancelled) sessions
  // with no attendance marked yet. Coaches only.
  let reviewNeeded: { id: string; title: string | null; startsAt: string | null; typeLabel: string }[] = [];
  if (canManage && roster.length > 0) {
    const markedEventIds = new Set(
      (await db.select().from(attendance).where(eq(attendance.teamId, teamId))).map((row) => row.eventId),
    );
    reviewNeeded = liveEvents
      .filter((event) => isEligibleSession({ status: event.status, startsAt: event.startsAt }, now))
      .filter((event) => !markedEventIds.has(event.id))
      .sort((a, b) => String(b.startsAt).localeCompare(String(a.startsAt)))
      .slice(0, 5)
      .map((event) => ({
        id: event.id,
        title: event.title,
        startsAt: event.startsAt,
        typeLabel: eventTypeLabel(event.type ?? "", team.sport),
      }));
  }

  return c.json({
    team: serializeTeam(team, membership.role),
    canManage,
    generatedAt: nowIso(),
    summary: {
      rosterSize: roster.length,
      upcomingCount: upcoming.length,
      hasPlayers: roster.length > 0,
      hasEvents: liveEvents.length > 0,
    },
    nextSession,
    reviewNeeded,
  });

});

teamRoutes.patch("/:teamId", async (c) => {
  const user = c.get("user")!;
  const teamId = c.req.param("teamId");
  const membership = await getMembership(c.env, teamId, user.id);
  const team = await getTeam(c.env, teamId);
  if (!team || !membership) {
    return c.json({ error: "Team not found." }, 404);
  }
  if (team.suspendedAt) {
    return c.json({ error: "This team is paused by the site owner." }, 403);
  }
  if (!membershipCanManage(membership)) {
    return c.json({ error: "Only coaches and owners can update team details." }, 403);
  }
  const body = await readJson(c.req.raw);
  const name = body.name == null ? team.name : requiredString(body.name, 80);
  const ageGroup = body.ageGroup == null ? team.ageGroup : requiredString(body.ageGroup, 40);
  const season = body.season == null ? team.season : requiredString(body.season, 40);
  const sport = body.sport == null ? team.sport : body.sport;
  const customSport =
    body.customSport === undefined ? team.customSport : optionalString(body.customSport, 80);
  if (!name || !ageGroup || !season || typeof sport !== "string" || !isSportId(sport)) {
    return c.json({ error: "Enter a team name, sport, age group, and season." }, 400);
  }
  if (sport === "custom" && !customSport) {
    return c.json({ error: "Name the custom sport." }, 400);
  }
  const db = drizzle(c.env.DB);
  await db
    .update(teams)
    .set({
      name,
      sport,
      customSport: sport === "custom" ? customSport : null,
      ageGroup,
      season,
      updatedAt: nowIso(),
    })
    .where(eq(teams.id, teamId));
  const updated = await getTeam(c.env, teamId);
  return c.json({ team: serializeTeam(updated!, membership.role) });
});
