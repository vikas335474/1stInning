import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { playerGuardians, players } from "../db/schema";
import type { Env } from "../env";

export async function linkedPlayerIds(env: Env, teamId: string, userId: string): Promise<string[]> {
  const db = drizzle(env.DB);
  const asPlayer = await db
    .select({ id: players.id })
    .from(players)
    .where(and(eq(players.teamId, teamId), eq(players.userId, userId)));
  const asGuardian = await db
    .select({ playerId: playerGuardians.playerId })
    .from(playerGuardians)
    .where(and(eq(playerGuardians.teamId, teamId), eq(playerGuardians.userId, userId)));
  return [...new Set([...asPlayer.map((row) => row.id), ...asGuardian.map((row) => row.playerId)])];
}

export async function userCanRsvpForPlayer(
  env: Env,
  teamId: string,
  userId: string,
  playerId: string,
): Promise<boolean> {
  const ids = await linkedPlayerIds(env, teamId, userId);
  return ids.includes(playerId);
}
