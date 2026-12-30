import type { Env, PublicUser } from "../env";
import { getMembership, getTeam } from "./access";

export async function requireMember(
  c: { env: Env; get: (key: "user") => PublicUser | null },
  teamId: string,
) {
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
