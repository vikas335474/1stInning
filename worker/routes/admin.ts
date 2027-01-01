import { count, desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { adminEvents, players, teams, users } from "../db/schema";
import type { Env, PublicUser } from "../env";
import { getSessionUser } from "../lib/session";
import { isSiteAdmin, readSiteSettings, recordAdminEvent, writeSiteSetting } from "../lib/site";
import { nowIso } from "../lib/time";
import { optionalString, readJson, requiredString } from "../lib/validate";

type AppEnv = { Bindings: Env; Variables: { user: PublicUser | null } };

export const adminRoutes = new Hono<AppEnv>();
export const siteRoutes = new Hono<AppEnv>();

siteRoutes.get("/promotion", async (c) => {
  const settings = await readSiteSettings(c.env);
  if (!settings.promotionEnabled || !settings.promotionTitle) {
    return c.json({ promotion: null });
  }
  return c.json({
    promotion: { title: settings.promotionTitle, body: settings.promotionBody },
  });
});

adminRoutes.use("*", async (c, next) => {
  const user = await getSessionUser(c.env, c.req.raw);
  if (!user) return c.json({ error: "Sign in to continue." }, 401);
  if (!(await isSiteAdmin(c.env, user))) {
    return c.json({ error: "Only the site owner can open this page." }, 403);
  }
  c.set("user", user);
  await next();
});

adminRoutes.get("/", async (c) => {
  const db = drizzle(c.env.DB);
  const [userCount, teamCount, playerCount, settings, recentUsers, recentTeams, events] = await Promise.all([
    db.select({ value: count() }).from(users).get(),
    db.select({ value: count() }).from(teams).get(),
    db.select({ value: count() }).from(players).get(),
    readSiteSettings(c.env),
    db
      .select({ id: users.id, email: users.email, name: users.name, createdAt: users.createdAt })
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(20),
    db
      .select({
        id: teams.id,
        name: teams.name,
        sport: teams.sport,
        ownerId: teams.ownerId,
        suspendedAt: teams.suspendedAt,
        createdAt: teams.createdAt,
      })
      .from(teams)
      .orderBy(desc(teams.createdAt))
      .limit(30),
    db.select().from(adminEvents).orderBy(desc(adminEvents.createdAt)).limit(40),
  ]);

  return c.json({
    counts: {
      users: userCount?.value ?? 0,
      teams: teamCount?.value ?? 0,
      players: playerCount?.value ?? 0,
    },
    settings,
    users: recentUsers,
    teams: recentTeams,
    events,
    adminRule: c.env.SITE_ADMIN_EMAIL?.trim()
      ? "Signed in as the configured site owner."
      : "No site-owner email is configured, so the earliest account is the site owner.",
  });
});

adminRoutes.patch("/settings", async (c) => {
  const body = await readJson(c.req.raw);
  if (typeof body.teamCreationEnabled === "boolean") {
    await writeSiteSetting(c.env, "team_creation_enabled", body.teamCreationEnabled ? "1" : "0");
  }
  if (body.freeTeamLimit != null) {
    const limit = Number(body.freeTeamLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      return c.json({ error: "Team limit must be a whole number from 1 to 50." }, 400);
    }
    await writeSiteSetting(c.env, "free_team_limit", String(limit));
  }
  if (typeof body.promotionEnabled === "boolean") {
    await writeSiteSetting(c.env, "promotion_enabled", body.promotionEnabled ? "1" : "0");
  }
  if (body.promotionTitle !== undefined) {
    await writeSiteSetting(c.env, "promotion_title", optionalString(body.promotionTitle, 80) ?? "");
  }
  if (body.promotionBody !== undefined) {
    await writeSiteSetting(c.env, "promotion_body", optionalString(body.promotionBody, 280) ?? "");
  }
  await recordAdminEvent(c.env, "settings_updated", "Site settings were updated.");
  return c.json({ settings: await readSiteSettings(c.env) });
});

adminRoutes.post("/teams/:teamId/suspend", async (c) => {
  const db = drizzle(c.env.DB);
  const team = await db.select().from(teams).where(eq(teams.id, c.req.param("teamId"))).get();
  if (!team) return c.json({ error: "Team not found." }, 404);
  const body = await readJson(c.req.raw);
  const suspend = body.suspend !== false;
  await db
    .update(teams)
    .set({ suspendedAt: suspend ? nowIso() : null, updatedAt: nowIso() })
    .where(eq(teams.id, team.id));
  await recordAdminEvent(
    c.env,
    suspend ? "team_suspended" : "team_restored",
    `${team.name} was ${suspend ? "paused" : "restored"}.`,
  );
  return c.json({ ok: true, suspended: suspend });
});

adminRoutes.post("/note", async (c) => {
  const body = await readJson(c.req.raw);
  const detail = requiredString(body.detail, 400);
  if (!detail) return c.json({ error: "Enter a note." }, 400);
  await recordAdminEvent(c.env, "note", detail);
  return c.json({ ok: true });
});
