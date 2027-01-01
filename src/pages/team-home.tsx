import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useOutletContext, useParams } from "react-router-dom";
import { CoachGuide } from "@/components/coach-guide";
import { ErrorState, LoadingState } from "@/components/status";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  const { canManage } = useOutletContext<{ team: Team; canManage: boolean }>();
  const [home, setHome] = useState<TeamHome | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!teamId) return;
    void api<TeamHome>(`/api/teams/${teamId}/home`)
      .then((data) => setHome(data))
      .catch((err) => setError(err instanceof ApiError ? err.message : "Could not load this team."));
  }, [teamId]);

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

      <p className="text-xs text-muted-foreground">As of {formatWhen(home.generatedAt)}. Reopen the team to refresh.</p>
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
