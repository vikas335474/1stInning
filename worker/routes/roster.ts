import { and, count, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { isInviteRole } from "../../shared/roles";
import { invites, playerGuardians, players, teamMembers, users } from "../db/schema";
import type { Env, PublicUser } from "../env";
import { getMembership, getTeam, membershipCanManage } from "../lib/access";
import { newId, randomToken, sha256Hex } from "../lib/crypto";
import { emailConfigured, isLocalDev, sendEmail } from "../lib/email";
import { getSessionUser } from "../lib/session";
import { addMs, nowIso } from "../lib/time";
import { setTeamMetric } from "../lib/usage";
import { normalizeEmail, optionalString, readJson, requiredString } from "../lib/validate";

type AppEnv = { Bindings: Env; Variables: { user: PublicUser | null } };

export const rosterRoutes = new Hono<AppEnv>();

rosterRoutes.use("*", async (c, next) => {
  const user = await getSessionUser(c.env, c.req.raw);
  if (!user) {
    return c.json({ error: "Sign in to continue." }, 401);
  }
  c.set("user", user);
  await next();
});

async function requireMember(c: { env: Env; get: (key: "user") => PublicUser | null }, teamId: string) {
  const user = c.get("user");
  if (!user) {
    return { error: "Sign in to continue.", status: 401 as const };
  }
  const team = await getTeam(c.env, teamId);
  const membership = await getMembership(c.env, teamId, user.id);
  if (!team || !membership) {
    return { error: "Team not found.", status: 404 as const };
  }
  return { user, team, membership };
}

rosterRoutes.get("/:teamId/players", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  const db = drizzle(c.env.DB);
  const rows = await db
    .select()
    .from(players)
    .where(eq(players.teamId, access.team.id));
  const guardians = await db
    .select()
    .from(playerGuardians)
    .where(eq(playerGuardians.teamId, access.team.id));
  return c.json({
    players: rows.map((player) => ({
      ...player,
      guardianUserIds: guardians
        .filter((row) => row.playerId === player.id)
        .map((row) => row.userId),
    })),
    canManage: membershipCanManage(access.membership),
  });
});

rosterRoutes.post("/:teamId/players", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can change the roster." }, 403);
  }
  const body = await readJson(c.req.raw);
  const name = requiredString(body.name, 80);
  if (!name) {
    return c.json({ error: "Enter the player's name." }, 400);
  }
  const timestamp = nowIso();
  const player = {
    id: newId(),
    teamId: access.team.id,
    name,
    jerseyNumber: optionalString(body.jerseyNumber, 8),
    position: optionalString(body.position, 40),
    notes: optionalString(body.notes, 240),
    userId: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  const db = drizzle(c.env.DB);
  await db.insert(players).values(player);
  const total = await db
    .select({ value: count() })
    .from(players)
    .where(eq(players.teamId, access.team.id))
    .get();
  await setTeamMetric(c.env, access.team.id, "roster_players", total?.value ?? 0);
  return c.json({ player }, 201);
});

rosterRoutes.patch("/:teamId/players/:playerId", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can change the roster." }, 403);
  }
  const db = drizzle(c.env.DB);
  const existing = await db
    .select()
    .from(players)
    .where(and(eq(players.id, c.req.param("playerId")), eq(players.teamId, access.team.id)))
    .get();
  if (!existing) {
    return c.json({ error: "Player not found." }, 404);
  }
  const body = await readJson(c.req.raw);
  const name = body.name == null ? existing.name : requiredString(body.name, 80);
  if (!name) {
    return c.json({ error: "Enter the player's name." }, 400);
  }
  const updated = {
    name,
    jerseyNumber:
      body.jerseyNumber === undefined ? existing.jerseyNumber : optionalString(body.jerseyNumber, 8),
    position: body.position === undefined ? existing.position : optionalString(body.position, 40),
    notes: body.notes === undefined ? existing.notes : optionalString(body.notes, 240),
    updatedAt: nowIso(),
  };
  await db
    .update(players)
    .set(updated)
    .where(and(eq(players.id, existing.id), eq(players.teamId, access.team.id)));
  return c.json({ player: { ...existing, ...updated } });
});

rosterRoutes.delete("/:teamId/players/:playerId", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can change the roster." }, 403);
  }
  const db = drizzle(c.env.DB);
  const existing = await db
    .select()
    .from(players)
    .where(and(eq(players.id, c.req.param("playerId")), eq(players.teamId, access.team.id)))
    .get();
  if (!existing) {
    return c.json({ error: "Player not found." }, 404);
  }
  await db
    .delete(players)
    .where(and(eq(players.id, existing.id), eq(players.teamId, access.team.id)));
  const total = await db
    .select({ value: count() })
    .from(players)
    .where(eq(players.teamId, access.team.id))
    .get();
  await setTeamMetric(c.env, access.team.id, "roster_players", total?.value ?? 0);
  return c.json({ ok: true });
});

rosterRoutes.get("/:teamId/members", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  const db = drizzle(c.env.DB);
  const rows = await db
    .select({
      id: teamMembers.id,
      userId: teamMembers.userId,
      role: teamMembers.role,
      status: teamMembers.status,
      name: users.name,
      email: users.email,
    })
    .from(teamMembers)
    .innerJoin(users, eq(users.id, teamMembers.userId))
    .where(eq(teamMembers.teamId, access.team.id));
  return c.json({ members: rows, canManage: membershipCanManage(access.membership) });
});

rosterRoutes.get("/:teamId/invites", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can view invites." }, 403);
  }
  const db = drizzle(c.env.DB);
  const rows = await db.select().from(invites).where(eq(invites.teamId, access.team.id));
  return c.json({
    invites: rows.map((invite) => ({
      id: invite.id,
      email: invite.email,
      role: invite.role,
      expiresAt: invite.expiresAt,
      acceptedAt: invite.acceptedAt,
      createdAt: invite.createdAt,
    })),
  });
});

rosterRoutes.post("/:teamId/invites", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can send invites." }, 403);
  }
  const body = await readJson(c.req.raw);
  const role = typeof body.role === "string" ? body.role : "";
  if (!isInviteRole(role)) {
    return c.json({ error: "Choose a role: coach, parent, or player." }, 400);
  }
  const email = body.email ? normalizeEmail(body.email) : null;
  if (body.email && !email) {
    return c.json({ error: "Enter a valid email, or leave it blank for a shareable link." }, 400);
  }
  const playerId = optionalString(body.playerId, 80);
  const db = drizzle(c.env.DB);
  if (playerId) {
    const player = await db
      .select()
      .from(players)
      .where(and(eq(players.id, playerId), eq(players.teamId, access.team.id)))
      .get();
    if (!player) {
      return c.json({ error: "That player is not on this roster." }, 400);
    }
  }
  const token = randomToken();
  const timestamp = nowIso();
  const invite = {
    id: newId(),
    teamId: access.team.id,
    email,
    tokenHash: await sha256Hex(token),
    role,
    playerId,
    invitedBy: access.user.id,
    expiresAt: addMs(1000 * 60 * 60 * 24 * 14),
    acceptedAt: null,
    acceptedBy: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  await db.insert(invites).values(invite);
  const origin = new URL(c.req.url).origin;
  const inviteUrl = `${origin}/invite/${token}`;
  let delivered = false;
  if (email) {
    delivered = await sendEmail(c.env, {
      to: email,
      subject: `Join ${access.team.name} on 1stInning`,
      text: `You were invited to ${access.team.name} as ${role}. Open this link to join:\n\n${inviteUrl}`,
    });
    if (!delivered) {
      console.log(`[1stInning] Invite link for ${email}: ${inviteUrl}`);
    }
  }
  const showLink = !delivered || isLocalDev(c.env) || !emailConfigured(c.env);
  return c.json(
    {
      invite: {
        id: invite.id,
        email: invite.email,
        role: invite.role,
        expiresAt: invite.expiresAt,
      },
      inviteUrl: showLink ? inviteUrl : inviteUrl,
      delivered,
      message: delivered
        ? "Invite email sent. You can also copy the link."
        : "Invite created. Copy the link and send it yourself.",
    },
    201,
  );
});
