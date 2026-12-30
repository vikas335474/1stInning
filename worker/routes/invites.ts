import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { isTeamRole } from "../../shared/roles";
import { sportDisplayName } from "../../shared/sports";
import { invites, playerGuardians, players, teamMembers, teams } from "../db/schema";
import type { Env, PublicUser } from "../env";
import { getMembership } from "../lib/access";
import { newId, sha256Hex } from "../lib/crypto";
import { getSessionUser } from "../lib/session";
import { isExpired, nowIso } from "../lib/time";

type AppEnv = { Bindings: Env; Variables: { user: PublicUser | null } };

export const invitePublicRoutes = new Hono<AppEnv>();

async function loadInvite(env: Env, token: string) {
  const db = drizzle(env.DB);
  const tokenHash = await sha256Hex(token);
  const invite = await db.select().from(invites).where(eq(invites.tokenHash, tokenHash)).get();
  if (!invite) {
    return null;
  }
  const team = await db.select().from(teams).where(eq(teams.id, invite.teamId)).get();
  if (!team) {
    return null;
  }
  return { invite, team };
}

invitePublicRoutes.get("/:token", async (c) => {
  const loaded = await loadInvite(c.env, c.req.param("token"));
  if (!loaded) {
    return c.json({ error: "This invite link is not valid." }, 404);
  }
  const expired = isExpired(loaded.invite.expiresAt);
  return c.json({
    invite: {
      role: loaded.invite.role,
      email: loaded.invite.email,
      expiresAt: loaded.invite.expiresAt,
      acceptedAt: loaded.invite.acceptedAt,
      expired,
    },
    team: {
      id: loaded.team.id,
      name: loaded.team.name,
      sportName: sportDisplayName(loaded.team.sport, loaded.team.customSport),
      ageGroup: loaded.team.ageGroup,
      season: loaded.team.season,
    },
  });
});

invitePublicRoutes.post("/:token/accept", async (c) => {
  const user = await getSessionUser(c.env, c.req.raw);
  if (!user) {
    return c.json({ error: "Sign in to accept this invite." }, 401);
  }
  const loaded = await loadInvite(c.env, c.req.param("token"));
  if (!loaded) {
    return c.json({ error: "This invite link is not valid." }, 404);
  }
  if (loaded.invite.acceptedAt) {
    return c.json({ error: "This invite has already been used." }, 409);
  }
  if (isExpired(loaded.invite.expiresAt)) {
    return c.json({ error: "This invite has expired. Ask a coach for a new link." }, 410);
  }
  if (loaded.invite.email && loaded.invite.email !== user.email) {
    return c.json({ error: "This invite was sent to a different email address." }, 403);
  }
  if (!isTeamRole(loaded.invite.role) || loaded.invite.role === "owner") {
    return c.json({ error: "This invite has an invalid role." }, 400);
  }

  const existing = await getMembership(c.env, loaded.team.id, user.id);
  const db = drizzle(c.env.DB);
  const timestamp = nowIso();
  if (!existing) {
    await db.insert(teamMembers).values({
      id: newId(),
      teamId: loaded.team.id,
      userId: user.id,
      role: loaded.invite.role,
      status: "active",
      createdAt: timestamp,
      updatedAt: timestamp,
    });
  }
  if (loaded.invite.playerId) {
    if (loaded.invite.role === "parent") {
      const existingLink = await db
        .select()
        .from(playerGuardians)
        .where(
          and(
            eq(playerGuardians.playerId, loaded.invite.playerId),
            eq(playerGuardians.userId, user.id),
          ),
        )
        .get();
      if (!existingLink) {
        await db.insert(playerGuardians).values({
          id: newId(),
          teamId: loaded.team.id,
          playerId: loaded.invite.playerId,
          userId: user.id,
          createdAt: timestamp,
          updatedAt: timestamp,
        });
      }
    } else {
      await db
        .update(players)
        .set({ userId: user.id, updatedAt: timestamp })
        .where(and(eq(players.id, loaded.invite.playerId), eq(players.teamId, loaded.team.id)));
    }
  }
  await db
    .update(invites)
    .set({ acceptedAt: timestamp, acceptedBy: user.id, updatedAt: timestamp })
    .where(eq(invites.id, loaded.invite.id));

  return c.json({
    ok: true,
    teamId: loaded.team.id,
    role: existing?.role ?? loaded.invite.role,
  });
});
