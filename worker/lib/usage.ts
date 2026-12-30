import { and, eq, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { usageMetrics } from "../db/schema";
import type { Env } from "../env";
import { newId } from "./crypto";
import { nowIso } from "./time";

export async function setAccountMetric(
  env: Env,
  userId: string,
  metric: string,
  value: number,
): Promise<void> {
  const db = drizzle(env.DB);
  const existing = await db
    .select()
    .from(usageMetrics)
    .where(
      and(
        eq(usageMetrics.userId, userId),
        isNull(usageMetrics.teamId),
        eq(usageMetrics.metric, metric),
        eq(usageMetrics.period, "lifetime"),
      ),
    )
    .get();
  const timestamp = nowIso();
  if (existing) {
    await db
      .update(usageMetrics)
      .set({ value, updatedAt: timestamp })
      .where(eq(usageMetrics.id, existing.id));
    return;
  }
  await db.insert(usageMetrics).values({
    id: newId(),
    teamId: null,
    userId,
    metric,
    value,
    period: "lifetime",
    createdAt: timestamp,
    updatedAt: timestamp,
  });
}

export async function incrementTeamMetric(
  env: Env,
  teamId: string,
  metric: string,
  by = 1,
): Promise<number> {
  const db = drizzle(env.DB);
  const existing = await db
    .select()
    .from(usageMetrics)
    .where(
      and(
        eq(usageMetrics.teamId, teamId),
        eq(usageMetrics.metric, metric),
        eq(usageMetrics.period, "lifetime"),
      ),
    )
    .get();
  const next = (existing?.value ?? 0) + by;
  await setTeamMetric(env, teamId, metric, next);
  return next;
}

export async function setTeamMetric(
  env: Env,
  teamId: string,
  metric: string,
  value: number,
): Promise<void> {
  const db = drizzle(env.DB);
  const existing = await db
    .select()
    .from(usageMetrics)
    .where(
      and(
        eq(usageMetrics.teamId, teamId),
        eq(usageMetrics.metric, metric),
        eq(usageMetrics.period, "lifetime"),
      ),
    )
    .get();
  const timestamp = nowIso();
  if (existing) {
    await db
      .update(usageMetrics)
      .set({ value, updatedAt: timestamp })
      .where(eq(usageMetrics.id, existing.id));
    return;
  }
  await db.insert(usageMetrics).values({
    id: newId(),
    teamId,
    userId: null,
    metric,
    value,
    period: "lifetime",
    createdAt: timestamp,
    updatedAt: timestamp,
  });
}
