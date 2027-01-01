import { asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { FREE_TEAM_LIMIT } from "../../shared/roles";
import { adminEvents, siteSettings, users } from "../db/schema";
import type { Env, PublicUser } from "../env";
import { newId } from "./crypto";
import { nowIso } from "./time";

export type SiteSettings = {
  teamCreationEnabled: boolean;
  freeTeamLimit: number;
  promotionEnabled: boolean;
  promotionTitle: string;
  promotionBody: string;
};

const DEFAULTS: SiteSettings = {
  teamCreationEnabled: true,
  freeTeamLimit: FREE_TEAM_LIMIT,
  promotionEnabled: false,
  promotionTitle: "",
  promotionBody: "",
};

export async function readSiteSettings(env: Env): Promise<SiteSettings> {
  const db = drizzle(env.DB);
  const rows = await db.select().from(siteSettings);
  const map = new Map(rows.map((row) => [row.key, row.value]));
  const limit = Number(map.get("free_team_limit") ?? DEFAULTS.freeTeamLimit);
  return {
    teamCreationEnabled: (map.get("team_creation_enabled") ?? "1") !== "0",
    freeTeamLimit: Number.isFinite(limit) && limit >= 1 && limit <= 50 ? limit : DEFAULTS.freeTeamLimit,
    promotionEnabled: map.get("promotion_enabled") === "1",
    promotionTitle: map.get("promotion_title") ?? "",
    promotionBody: map.get("promotion_body") ?? "",
  };
}

export async function writeSiteSetting(env: Env, key: string, value: string): Promise<void> {
  const db = drizzle(env.DB);
  const timestamp = nowIso();
  await db
    .insert(siteSettings)
    .values({ key, value, updatedAt: timestamp })
    .onConflictDoUpdate({
      target: siteSettings.key,
      set: { value, updatedAt: timestamp },
    });
}

export async function recordAdminEvent(env: Env, kind: string, detail: string): Promise<void> {
  try {
    const db = drizzle(env.DB);
    await db.insert(adminEvents).values({
      id: newId(),
      kind,
      detail: detail.slice(0, 400),
      createdAt: nowIso(),
    });
  } catch (error) {
    console.error("Could not record admin event", error instanceof Error ? error.message : "unknown");
  }
}

export async function isSiteAdmin(env: Env, user: PublicUser | null): Promise<boolean> {
  if (!user) return false;
  const configured = env.SITE_ADMIN_EMAIL?.trim().toLowerCase();
  if (configured) return user.email === configured;
  const db = drizzle(env.DB);
  const first = await db.select({ email: users.email }).from(users).orderBy(asc(users.createdAt)).limit(1).get();
  return first?.email === user.email;
}

export async function settingValue(env: Env, key: string): Promise<string | null> {
  const db = drizzle(env.DB);
  const row = await db.select().from(siteSettings).where(eq(siteSettings.key, key)).get();
  return row?.value ?? null;
}
