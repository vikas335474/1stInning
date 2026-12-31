import { Hono } from "hono";
import { drizzle } from "drizzle-orm/d1";
import { featureFlags } from "./db/schema";
import type { Env, PublicUser } from "./env";
import { csrfRejected } from "./lib/csrf";
import { authRoutes } from "./routes/auth";
import { calendarFeedRoutes, calendarRoutes } from "./routes/calendar";
import { eventRoutes } from "./routes/events";
import { exportRoutes } from "./routes/exports";
import { insightRoutes } from "./routes/insights";
import { invitePublicRoutes } from "./routes/invites";
import { messageRoutes } from "./routes/messages";
import { notificationRoutes } from "./routes/notifications";
import { rosterRoutes } from "./routes/roster";
import { teamRoutes } from "./routes/teams";
import { usageRoutes } from "./routes/usage";

type AppEnv = { Bindings: Env; Variables: { user: PublicUser | null } };

const app = new Hono<AppEnv>();

app.use("/api/*", async (c, next) => {
  if (csrfRejected(c.req.raw)) {
    return c.json({ error: "This request was blocked because it came from another site." }, 403);
  }
  await next();
});

app.get("/api/health", (c) => c.json({ ok: true, service: "1stInning" }));

app.get("/api/feature-flags", async (c) => {
  const db = drizzle(c.env.DB);
  const flags = await db.select().from(featureFlags);
  return c.json({
    flags: Object.fromEntries(flags.map((flag) => [flag.key, Boolean(flag.enabled)])),
  });
});

app.route("/api/auth", authRoutes);
app.route("/api/notifications", notificationRoutes);
app.route("/api/usage", usageRoutes);
app.route("/api/teams", teamRoutes);
app.route("/api/teams", rosterRoutes);
app.route("/api/teams", eventRoutes);
app.route("/api/teams", insightRoutes);
app.route("/api/teams", messageRoutes);
app.route("/api/teams", calendarRoutes);
app.route("/api/teams", exportRoutes);
app.route("/api/calendar", calendarFeedRoutes);
app.route("/api/invites", invitePublicRoutes);

app.notFound((c) => {
  if (c.req.path.startsWith("/api/")) {
    return c.json({ error: "Not found." }, 404);
  }
  return c.text("Not found", 404);
});

app.onError((error, c) => {
  const message = error instanceof Error ? error.message : "unknown error";
  console.error(message.split("\n")[0]?.replace(/params:[\s\S]*/i, "params: [redacted]"));
  return c.json({ error: "Something went wrong. Try again." }, 500);
});

export default app;
