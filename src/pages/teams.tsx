import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState } from "@/components/status";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CoachGuide } from "@/components/coach-guide";
import { PromotionBanner } from "@/components/promotion-banner";
import { api, ApiError, type Team } from "@/lib/api";
import { sportArt, sportArtAlt } from "@/lib/sport-art";
import { canManageRoster, roleLabel, type TeamRole } from "../../shared/roles";

export function TeamsPage() {
  const [teams, setTeams] = useState<Team[] | null>(null);
  const [usage, setUsage] = useState<{ ownedTeams: number; freeTeamLimit: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      const data = await api<{ teams: Team[]; usage: { ownedTeams: number; freeTeamLimit: number } }>(
        "/api/teams",
      );
      setTeams(data.teams);
      setUsage(data.usage);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load teams.");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  if (error) {
    return <ErrorState message={error} onRetry={() => void load()} />;
  }
  if (!teams) {
    return <LoadingState label="Loading your teams…" />;
  }

  const activeTeams = teams.filter((team) => !team.archivedAt);
  const archivedTeams = teams.filter((team) => team.archivedAt);
  const atLimit = (usage?.ownedTeams ?? 0) >= (usage?.freeTeamLimit ?? 3);
  const managedTeam = activeTeams.find((team) => canManageRoster(team.role as TeamRole));
  const showGuide = activeTeams.length === 0 || Boolean(managedTeam);

  return (
    <div className="space-y-5">
      <PromotionBanner />
      {showGuide ? <CoachGuide teamId={managedTeam?.id} /> : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-semibold">Your teams</h1>
          <p className="text-sm text-muted-foreground">
            Free plan: {usage?.ownedTeams ?? 0} of {usage?.freeTeamLimit ?? 3} owned teams used.
          </p>
        </div>
        <Button nativeButton={false} render={<Link to="/teams/new" />} disabled={atLimit}>
          Create team
        </Button>
      </div>
      {atLimit ? (
        <p className="rounded-lg border bg-muted px-3 py-2 text-sm">
          You have reached the free limit of {usage?.freeTeamLimit ?? 3} teams per account. You can still join other teams by invite.
        </p>
      ) : null}
      {archivedTeams.length > 0 ? (
        <p className="rounded-lg border bg-muted px-3 py-2 text-sm text-muted-foreground">
          {archivedTeams.length} archived team{archivedTeams.length === 1 ? "" : "s"} are kept below for their
          history and do not count toward your free-team limit.
        </p>
      ) : null}
      {activeTeams.length === 0 ? (
        <EmptyState
          title="No teams yet"
          body="Create a team to start a roster, or open an invite link from your coach."
          action={
            <Button nativeButton={false} render={<Link to="/teams/new" />}>Create free team</Button>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {activeTeams.map((team) => (
            <Link key={team.id} to={`/teams/${team.id}`} className="sport-card">
              <Card className="h-full overflow-hidden pt-0 transition-transform hover:-translate-y-0.5">
                <img
                  src={sportArt(team.sport)}
                  alt={sportArtAlt(team.sport, team.sportName)}
                  className="photo-banner h-32 w-full object-cover"
                />
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle>{team.name}</CardTitle>
                    <Badge variant="secondary">{roleLabel(team.role as TeamRole)}</Badge>
                  </div>
                  <CardDescription>
                    {team.sportName} · {team.ageGroup} · {team.season}
                  </CardDescription>
                </CardHeader>
                <CardContent className="text-muted-foreground">
                  Open the team to see upcoming {team.labels.practicePlural.toLowerCase()} and {team.labels.matchPlural.toLowerCase()}.
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {archivedTeams.length > 0 ? (
        <div className="space-y-2">
          <h2 className="font-heading text-lg font-semibold text-muted-foreground">Archived teams</h2>
          {archivedTeams.map((team) => (
            <Link
              key={team.id}
              to={`/teams/${team.id}`}
              className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 hover:bg-muted/40"
            >
              <div>
                <p className="font-medium">{team.name}</p>
                <p className="text-xs text-muted-foreground">
                  {team.sportName} · {team.ageGroup} · {team.season}
                </p>
              </div>
              <Badge variant="outline">Archived</Badge>
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
