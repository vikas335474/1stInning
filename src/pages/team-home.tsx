import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useOutletContext, useParams } from "react-router-dom";
import { CoachGuide } from "@/components/coach-guide";
import { ErrorState, LoadingState } from "@/components/status";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api, ApiError, type Team } from "@/lib/api";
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
    <div className="space-y-4">
      {canManage ? <CoachGuide teamId={team.id} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
      <HomeTile
        title="Roster"
        body="Players, photos, parents, and invite links."
        to={`/teams/${team.id}/roster`}
        action="Open roster"
      />
      <HomeTile
        title={`${team.labels.practicePlural} and ${team.labels.matchPlural}`}
        body={`Upcoming dates, RSVP, and attendance. This team uses “${team.labels.practice}” and “${team.labels.match}”.`}
        to={`/teams/${team.id}/schedule`}
        action="Open schedule"
      />
      <HomeTile
        title="Messages"
        body="Team announcements from coaches and owners."
        to={`/teams/${team.id}/messages`}
        action="Open messages"
      />
      <HomeTile
        title="Insights"
        body="Attendance rates and a weekly summary for the squad."
        to={`/teams/${team.id}/insights`}
        action="Open insights"
      />
      </div>
    </div>
  );
}

function HomeTile({
  title,
  body,
  to,
  action,
}: {
  title: string;
  body: string;
  to: string;
  action: string;
}) {
  return (
    <Card className="transition-transform hover:-translate-y-0.5">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{body}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button nativeButton={false} render={<Link to={to} />}>
          {action}
        </Button>
      </CardContent>
    </Card>
  );
}
