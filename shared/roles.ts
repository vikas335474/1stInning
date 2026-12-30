export const TEAM_ROLES = ["owner", "coach", "parent", "player"] as const;
export type TeamRole = (typeof TEAM_ROLES)[number];

export const INVITE_ROLES = ["coach", "parent", "player"] as const;
export type InviteRole = (typeof INVITE_ROLES)[number];

export function isTeamRole(value: string): value is TeamRole {
  return (TEAM_ROLES as readonly string[]).includes(value);
}

export function isInviteRole(value: string): value is InviteRole {
  return (INVITE_ROLES as readonly string[]).includes(value);
}

export function canManageRoster(role: TeamRole): boolean {
  return role === "owner" || role === "coach";
}

export function roleLabel(role: TeamRole): string {
  switch (role) {
    case "owner":
      return "Owner";
    case "coach":
      return "Coach / Manager";
    case "parent":
      return "Parent";
    case "player":
      return "Player";
  }
}

export const FREE_TEAM_LIMIT = 3;
export const FREE_EVENT_SOFT_LIMIT = 500;
