import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { canManageRoster, isTeamRole, type TeamRole } from "../../shared/roles";
import { teamMembers, teams } from "../db/schema";
import type { Env } from "../env";

export type Membership = {
  teamId: string;
  userId: string;
  role: TeamRole;
  status: string;
};

export async function getMembership(
  env: Env,
  teamId: string,
  userId: string,
): Promise<Membership | null> {
  const db = drizzle(env.DB);
  const row = await db
    .select()
    .from(teamMembers)
    .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)))
    .get();
  if (!row || row.status !== "active" || !isTeamRole(row.role)) {
    return null;
  }
  return {
    teamId: row.teamId,
    userId: row.userId,
    role: row.role,
    status: row.status,
  };
}

export async function getTeam(env: Env, teamId: string) {
  const db = drizzle(env.DB);
  return db.select().from(teams).where(eq(teams.id, teamId)).get();
}

export function membershipCanManage(membership: Membership): boolean {
  return canManageRoster(membership.role);
}
