import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState } from "@/components/status";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CoachGuide } from "@/components/coach-guide";
import { PromotionBanner } from "@/components/promotion-banner";
import { api, ApiError, type Team } from "@/lib/api";
import { sportArt, sportArtAlt } from "@/lib/sport-art";
import { canManageRoster, roleLabel, type TeamRole } from "../../shared/roles";

export function TeamsPage() {
  const navigate = useNavigate();
  const [teams, setTeams] = useState<Team[] | null>(null);
  const [usage, setUsage] = useState<{ ownedTeams: number; freeTeamLimit: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rolloverTeam, setRolloverTeam] = useState<Team | null>(null);
  const [newSeason, setNewSeason] = useState("");
  const [archiveCurrent, setArchiveCurrent] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);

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

  async function toggleArchive(team: Team, archive: boolean) {
    if (archive && !confirm(`Archive ${team.name}? Its history stays readable and it frees a free-team slot. You can restore it later.`)) {
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      await api(`/api/teams/${team.id}/archive`, {
        method: "POST",
        body: JSON.stringify({ archived: archive }),
      });
      await load();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Could not update the team.");
    } finally {
      setBusy(false);
    }
  }

  function openRollover(team: Team) {
    setRolloverTeam(team);
    setNewSeason("");
    setArchiveCurrent(true);
    setActionError(null);
  }

  async function doRollover(submit: React.FormEvent) {
    submit.preventDefault();
    if (!rolloverTeam || !newSeason.trim()) return;
    setBusy(true);
    setActionError(null);
    try {
      const data = await api<{ team: Team }>(`/api/teams/${rolloverTeam.id}/rollover`, {
        method: "POST",
        body: JSON.stringify({ season: newSeason.trim(), archiveCurrent }),
      });
      setRolloverTeam(null);
      navigate(`/teams/${data.team.id}`);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Could not roll the team over.");
    } finally {
      setBusy(false);
    }
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => void load()} />;
  }
  if (!teams) {
    return <LoadingState label="Loading your teams…" />;
  }

  const activeTeams = teams.filter((team) => !team.archivedAt);
  const archivedTeams = teams.filter((team) => team.archivedAt);
  const ownedActive = activeTeams.filter((team) => team.role === "owner");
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
          You have reached the free limit of {usage?.freeTeamLimit ?? 3} teams per account. Archive a team below to free a slot, or join other teams by invite.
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

      {ownedActive.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Season and archive</CardTitle>
            <CardDescription>
              Start next season with the same roster, or archive a team you own. Archived teams keep all their
              history to read and do not use a free-team slot.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {actionError ? <ErrorState message={actionError} /> : null}
            {ownedActive.map((team) => (
              <div
                key={team.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2"
              >
                <div>
                  <p className="font-medium">{team.name}</p>
                  <p className="text-xs text-muted-foreground">{team.season}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => openRollover(team)}>
                    Start new season
                  </Button>
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => void toggleArchive(team, true)}>
                    Archive
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {archivedTeams.length > 0 ? (
        <div className="space-y-2">
          <h2 className="font-heading text-lg font-semibold text-muted-foreground">Archived teams</h2>
          {archivedTeams.map((team) => (
            <div
              key={team.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2"
            >
              <Link to={`/teams/${team.id}`} className="min-w-0 hover:underline">
                <p className="font-medium">{team.name}</p>
                <p className="text-xs text-muted-foreground">
                  {team.sportName} · {team.ageGroup} · {team.season}
                </p>
              </Link>
              <div className="flex items-center gap-2">
                <Badge variant="outline">Archived</Badge>
                {team.role === "owner" ? (
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => void toggleArchive(team, false)}>
                    Restore
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      <Dialog open={Boolean(rolloverTeam)} onOpenChange={(open) => (!open ? setRolloverTeam(null) : null)}>
        <DialogContent>
          <form onSubmit={(submit) => void doRollover(submit)}>
            <DialogHeader>
              <DialogTitle>Start a new season</DialogTitle>
              <DialogDescription>
                This creates a fresh team with {rolloverTeam?.name}'s name, sport, and age group, and copies the
                roster (names and contact details). The schedule, RSVPs, and attendance do not carry over. The
                old season is kept for its history.
              </DialogDescription>
            </DialogHeader>
            <div className="mt-4 space-y-3">
              <div className="space-y-2">
                <Label htmlFor="new-season">New season</Label>
                <Input
                  id="new-season"
                  value={newSeason}
                  onChange={(e) => setNewSeason(e.target.value)}
                  placeholder="2027 or Spring 2027"
                  required
                />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={archiveCurrent}
                  onChange={(e) => setArchiveCurrent(e.target.checked)}
                />
                Archive the current season (recommended — frees a free-team slot)
              </label>
              {!archiveCurrent ? (
                <p className="text-xs text-muted-foreground">
                  Keeping both active uses two of your free-team slots.
                </p>
              ) : null}
              {actionError ? <ErrorState message={actionError} /> : null}
            </div>
            <DialogFooter className="mt-4">
              <Button type="submit" disabled={busy || !newSeason.trim()}>
                {busy ? "Working…" : "Create new season"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
