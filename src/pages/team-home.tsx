import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useParams } from "react-router-dom";
import { ErrorState, LoadingState } from "@/components/status";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api, ApiError, type Team } from "@/lib/api";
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
      <nav className="flex gap-2 overflow-x-auto pb-1">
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
  const [team, setTeam] = useState<Team | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!teamId) return;
    void api<{ team: Team }>(`/api/teams/${teamId}`)
      .then((data) => setTeam(data.team))
      .catch((err) => setError(err instanceof ApiError ? err.message : "Could not load this team."));
  }, [teamId]);

  if (error) return <ErrorState message={error} />;
  if (!team) return <LoadingState label="Loading team home…" />;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Roster</CardTitle>
          <CardDescription>Players, parents, and invite links.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button nativeButton={false} render={<Link to={`/teams/${team.id}/roster`} />}>Open roster</Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{team.labels.practicePlural} and {team.labels.matchPlural}</CardTitle>
          <CardDescription>Upcoming dates, RSVP, and attendance for this team.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-muted-foreground">
            This team uses “{team.labels.practice}” and “{team.labels.match}” labels for {team.sportName}.
          </p>
          <Button nativeButton={false} render={<Link to={`/teams/${team.id}/schedule`} />}>
            Open schedule
          </Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Messages</CardTitle>
          <CardDescription>Team announcements from coaches and owners.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button nativeButton={false} render={<Link to={`/teams/${team.id}/messages`} />}>
            Open messages
          </Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Insights</CardTitle>
          <CardDescription>Attendance rates, playing-time stand-ins, and a weekly summary.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button nativeButton={false} render={<Link to={`/teams/${team.id}/insights`} />}>
            Open insights
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
