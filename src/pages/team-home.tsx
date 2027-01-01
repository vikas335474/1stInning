import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useNavigate, useOutletContext, useParams } from "react-router-dom";
import { CoachGuide } from "@/components/coach-guide";
import { ErrorState, LoadingState } from "@/components/status";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { api, ApiError, type Team, type TeamHome } from "@/lib/api";
import { formatWhen } from "@/lib/datetime";
import { sportArt, sportArtAlt } from "@/lib/sport-art";
import { roleLabel, type TeamRole } from "../../shared/roles";

export function TeamLayout() {
  const { teamId } = useParams();
  const [team, setTeam] = useState<Team | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    if (!teamId) return;
    setError(null);
    try {
      const data = await api<{ team: Team; canManage: boolean }>(`/api/teams/${teamId}`);
      setTeam(data.team);
      setCanManage(data.canManage);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load this team.");
    }
  }

  useEffect(() => {
    void load();
  }, [teamId]);

  if (error) {
    return <ErrorState message={error} onRetry={() => void load()} />;
  }
  if (!team) {
    return <LoadingState label="Loading team…" />;
  }

  const tabs = [
    { to: `/teams/${team.id}`, label: "Home", end: true },
    { to: `/teams/${team.id}/roster`, label: "Roster" },
    { to: `/teams/${team.id}/schedule`, label: "Schedule" },
    { to: `/teams/${team.id}/messages`, label: "Messages" },
    { to: `/teams/${team.id}/insights`, label: "Insights" },
  ];

  return (
    <div className="space-y-5">
      {team.suspendedAt ? (
        <p className="rounded-lg border bg-muted px-3 py-2 text-sm">
          This team is paused by the site owner. You can still view it, but changes are blocked.
        </p>
      ) : null}
      <div className="overflow-hidden rounded-3xl ring-1 ring-foreground/10">
        <img
          src={sportArt(team.sport)}
          alt={sportArtAlt(team.sport, team.sportName)}
          className="photo-banner h-36 w-full object-cover sm:h-48"
        />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">
            <Link to="/teams" className="underline">
              Teams
            </Link>
          </p>
          <h1 className="font-heading text-2xl font-semibold">{team.name}</h1>
          <p className="text-sm text-muted-foreground">
            {team.sportName} · {team.ageGroup} · {team.season}
          </p>
        </div>
        <Badge variant="secondary">{roleLabel(team.role as TeamRole)}</Badge>
      </div>
      <nav className="hidden gap-2 overflow-x-auto pb-1 sm:flex">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              `rounded-full px-3 py-1.5 text-sm whitespace-nowrap ${
                isActive ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              }`
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>
      <Outlet context={{ team, canManage }} />
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:hidden">
        <div className="mx-auto flex max-w-lg justify-around">
          {tabs.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                `rounded-md px-2 py-2 text-xs ${isActive ? "font-medium text-foreground" : "text-muted-foreground"}`
              }
            >
              {tab.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}

export function TeamHomePage() {
  const { teamId } = useParams();
  const navigate = useNavigate();
  const { canManage } = useOutletContext<{ team: Team; canManage: boolean }>();
  const [home, setHome] = useState<TeamHome | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rolloverOpen, setRolloverOpen] = useState(false);
  const [newSeason, setNewSeason] = useState("");
  const [archiveCurrent, setArchiveCurrent] = useState(true);
  const [seasonBusy, setSeasonBusy] = useState(false);
  const [seasonError, setSeasonError] = useState<string | null>(null);

  function loadHome() {
    if (!teamId) return;
    void api<TeamHome>(`/api/teams/${teamId}/home`)
      .then((data) => setHome(data))
      .catch((err) => setError(err instanceof ApiError ? err.message : "Could not load this team."));
  }

  useEffect(() => {
    loadHome();
  }, [teamId]);

  async function toggleArchive(archive: boolean) {
    if (!teamId) return;
    if (archive && !confirm("Archive this team? Its history stays readable and it frees a free-team slot. You can restore it later.")) {
      return;
    }
    setSeasonBusy(true);
    setSeasonError(null);
    try {
      await api(`/api/teams/${teamId}/archive`, {
        method: "POST",
        body: JSON.stringify({ archived: archive }),
      });
      loadHome();
    } catch (err) {
      setSeasonError(err instanceof ApiError ? err.message : "Could not update the team.");
    } finally {
      setSeasonBusy(false);
    }
  }

  async function doRollover(submit: React.FormEvent) {
    submit.preventDefault();
    if (!teamId || !newSeason.trim()) return;
    setSeasonBusy(true);
    setSeasonError(null);
    try {
      const data = await api<{ team: Team }>(`/api/teams/${teamId}/rollover`, {
        method: "POST",
        body: JSON.stringify({ season: newSeason.trim(), archiveCurrent }),
      });
      setRolloverOpen(false);
      navigate(`/teams/${data.team.id}`);
    } catch (err) {
      setSeasonError(err instanceof ApiError ? err.message : "Could not roll the team over.");
    } finally {
      setSeasonBusy(false);
    }
  }

  if (error) return <ErrorState message={error} />;
  if (!home) return <LoadingState label="Loading team home…" />;

  const { team, summary, nextSession, reviewNeeded } = home;
  const setup = !summary.hasPlayers
    ? {
        title: "Add your first players",
        body: "Start the roster, then you can post a session and collect RSVPs. You can also import a CSV.",
        to: `/teams/${team.id}/roster`,
        action: "Open roster",
      }
    : !summary.hasEvents
      ? {
          title: `Post your first ${team.labels.practice.toLowerCase()} or ${team.labels.match.toLowerCase()}`,
          body: "Add a date so the team can RSVP and you can take the register.",
          to: `/teams/${team.id}/schedule`,
          action: "Open schedule",
        }
      : summary.upcomingCount === 0
        ? {
            title: "Add your next session",
            body: "There is nothing upcoming. Post the next date to keep RSVPs going.",
            to: `/teams/${team.id}/schedule`,
            action: "Open schedule",
          }
        : null;

  return (
    <div className="space-y-4">
      {team.archivedAt ? (
        <Alert>
          <AlertTitle>Archived team</AlertTitle>
          <AlertDescription>
            This team was archived on {formatWhen(team.archivedAt)}. Its history stays here to read and it no
            longer uses a free-team slot. The owner can restore it below.
          </AlertDescription>
        </Alert>
      ) : null}

      {canManage ? <CoachGuide teamId={team.id} /> : null}

      {setup ? (
        <Card>
          <CardHeader>
            <CardTitle>{setup.title}</CardTitle>
            <CardDescription>{setup.body}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button nativeButton={false} render={<Link to={setup.to} />}>
              {setup.action}
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {nextSession ? (
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardTitle>{nextSession.title}</CardTitle>
                <CardDescription>
                  {formatWhen(nextSession.startsAt)}
                  {nextSession.location ? ` · ${nextSession.location}` : ""}
                </CardDescription>
              </div>
              <Badge variant="secondary">Next {nextSession.typeLabel.toLowerCase()}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {nextSession.playersYes} of {nextSession.rosterSize} player
              {nextSession.rosterSize === 1 ? "" : "s"} in · {nextSession.playersNoReply} no reply.
            </p>
            <Button nativeButton={false} render={<Link to={`/teams/${team.id}/schedule/${nextSession.id}`} />}>
              {canManage ? "Open roll call" : "RSVP and details"}
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {canManage && reviewNeeded.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Registers to review</CardTitle>
            <CardDescription>
              {reviewNeeded.length} past session{reviewNeeded.length === 1 ? "" : "s"} with no attendance marked
              yet.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {reviewNeeded.map((session) => (
              <Link
                key={session.id}
                to={`/teams/${team.id}/schedule/${session.id}`}
                className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 hover:bg-muted/40"
              >
                <div>
                  <p className="font-medium">{session.title}</p>
                  <p className="text-xs text-muted-foreground">{formatWhen(session.startsAt)}</p>
                </div>
                <Badge variant="outline">Take register</Badge>
              </Link>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-2 sm:grid-cols-2">
        <QuickLink to={`/teams/${team.id}/roster`} label="Roster" hint={`${summary.rosterSize} player${summary.rosterSize === 1 ? "" : "s"}`} />
        <QuickLink to={`/teams/${team.id}/schedule`} label="Schedule" hint={`${summary.upcomingCount} upcoming`} />
        <QuickLink to={`/teams/${team.id}/messages`} label="Messages" hint="Team announcements" />
        <QuickLink to={`/teams/${team.id}/insights`} label="Insights" hint="Attendance and summary" />
      </div>

      {team.role === "owner" ? (
        <Card>
          <CardHeader>
            <CardTitle>Season and archive</CardTitle>
            <CardDescription>
              Start next season with the same roster, or archive this team. Archived teams keep all their
              history to read and do not use one of your free-team slots.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {seasonError ? <ErrorState message={seasonError} /> : null}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={seasonBusy} onClick={() => setRolloverOpen(true)}>
                Start a new season
              </Button>
              {team.archivedAt ? (
                <Button variant="outline" disabled={seasonBusy} onClick={() => void toggleArchive(false)}>
                  Restore from archive
                </Button>
              ) : (
                <Button variant="outline" disabled={seasonBusy} onClick={() => void toggleArchive(true)}>
                  Archive this team
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ) : null}

      <p className="text-xs text-muted-foreground">As of {formatWhen(home.generatedAt)}. Reopen the team to refresh.</p>

      <Dialog open={rolloverOpen} onOpenChange={setRolloverOpen}>
        <DialogContent>
          <form onSubmit={(submit) => void doRollover(submit)}>
            <DialogHeader>
              <DialogTitle>Start a new season</DialogTitle>
              <DialogDescription>
                This creates a fresh team with the same name, sport, and age group, and copies the roster
                (names and contact details). The schedule, RSVPs, and attendance do not carry over. The old
                season is kept for its history.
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
              {seasonError ? <ErrorState message={seasonError} /> : null}
            </div>
            <DialogFooter className="mt-4">
              <Button type="submit" disabled={seasonBusy || !newSeason.trim()}>
                {seasonBusy ? "Working…" : "Create new season"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function QuickLink({ to, label, hint }: { to: string; label: string; hint: string }) {
  return (
    <Link
      to={to}
      className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="font-medium">{label}</span>
      <span className="text-xs text-muted-foreground">{hint}</span>
    </Link>
  );
}
