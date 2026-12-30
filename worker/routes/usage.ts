import { and, count, eq, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { FREE_EVENT_SOFT_LIMIT, FREE_TEAM_LIMIT } from "../../shared/roles";
import { events, teamMembers, usageMetrics } from "../db/schema";
import type { Env, PublicUser } from "../env";
import { requireMember } from "../lib/member";
import { getSessionUser } from "../lib/session";

type AppEnv = { Bindings: Env; Variables: { user: PublicUser | null } };

export const usageRoutes = new Hono<AppEnv>();

usageRoutes.get("/", async (c) => {
  const user = await getSessionUser(c.env, c.req.raw);
  if (!user) {
    return c.json({ error: "Sign in to continue." }, 401);
  }
  const db = drizzle(c.env.DB);
  const owned = await db
    .select()
    .from(teamMembers)
    .where(and(eq(teamMembers.userId, user.id), eq(teamMembers.role, "owner"), eq(teamMembers.status, "active")));
  const metrics = await db
    .select()
    .from(usageMetrics)
    .where(and(eq(usageMetrics.userId, user.id), isNull(usageMetrics.teamId)));
  const byMetric = Object.fromEntries(metrics.map((row) => [row.metric, row.value]));
  return c.json({
    plan: "free",
    ownedTeams: owned.length,
    freeTeamLimit: FREE_TEAM_LIMIT,
    eventSoftLimit: FREE_EVENT_SOFT_LIMIT,
    metrics: byMetric,
  });
});

usageRoutes.get("/teams/:teamId", async (c) => {
  const user = await getSessionUser(c.env, c.req.raw);
  if (!user) {
    return c.json({ error: "Sign in to continue." }, 401);
  }
  c.set("user", user);
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  const db = drizzle(c.env.DB);
  const total = await db
    .select({ value: count() })
    .from(events)
    .where(eq(events.teamId, access.team.id))
    .get();
  const eventsCreated = total?.value ?? 0;
  return c.json({
    plan: access.team.plan,
    eventsCreated,
    eventSoftLimit: FREE_EVENT_SOFT_LIMIT,
    softLimitReached: eventsCreated >= FREE_EVENT_SOFT_LIMIT,
  });
});
