import { Hono } from "hono";
import type { Env, PublicUser } from "../env";
import { computeTeamInsights } from "../lib/insights";
import { requireMember } from "../lib/member";
import { getSessionUser } from "../lib/session";

type AppEnv = { Bindings: Env; Variables: { user: PublicUser | null } };

export const insightRoutes = new Hono<AppEnv>();

insightRoutes.use("*", async (c, next) => {
  const user = await getSessionUser(c.env, c.req.raw);
  if (!user) {
    return c.json({ error: "Sign in to continue." }, 401);
  }
  c.set("user", user);
  await next();
});

insightRoutes.get("/:teamId/insights", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  const insights = await computeTeamInsights(c.env, access.team.id, access.team.sport);
  return c.json({
    insights,
    canManage: access.membership.role === "owner" || access.membership.role === "coach",
  });
});
