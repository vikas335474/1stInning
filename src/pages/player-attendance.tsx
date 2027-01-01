import { useEffect, useState } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState } from "@/components/status";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api, ApiError, type AttendanceHistoryItem, type Team } from "@/lib/api";
import { formatWhen } from "@/lib/datetime";

type TeamContext = { team: Team; canManage: boolean };

export function PlayerAttendancePage() {
  const { teamId, playerId } = useParams();
  const { team } = useOutletContext<TeamContext>();
  const [playerName, setPlayerName] = useState<string | null>(null);
  const [history, setHistory] = useState<AttendanceHistoryItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    if (!teamId || !playerId) return;
    setError(null);
    try {
      const data = await api<{
        player: { id: string; name: string };
        history: AttendanceHistoryItem[];
      }>(`/api/teams/${teamId}/players/${playerId}/attendance`);
      setPlayerName(data.player.name);
      setHistory(data.history);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load attendance history.");
    }
  }

  useEffect(() => {
    void load();
  }, [teamId, playerId]);

  if (error && !history) {
    return <ErrorState message={error} onRetry={() => void load()} />;
  }
  if (!history) {
    return <LoadingState label="Loading attendance…" />;
  }

  return (
    <div className="space-y-5">
      {error ? <ErrorState message={error} /> : null}
      <p className="text-sm text-muted-foreground">
        <Link className="underline" to={`/teams/${team.id}/roster`}>
          Roster
        </Link>
      </p>
      <div>
        <h2 className="font-heading text-xl font-semibold">{playerName} attendance</h2>
        <p className="text-sm text-muted-foreground">Marked sessions for this player.</p>
      </div>
      {history.length === 0 ? (
        <EmptyState
          title="No attendance yet"
          body="Marks appear here after a coach records attendance for an event."
        />
      ) : (
        <div className="grid gap-3">
          {history.map((item) => (
            <Link key={item.id} to={`/teams/${team.id}/schedule/${item.eventId}`}>
              <Card size="sm">
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <CardTitle>{item.title}</CardTitle>
                      <CardDescription>
                        {item.typeLabel} · {formatWhen(item.startsAt)}
                      </CardDescription>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Badge variant="secondary">{item.status}</Badge>
                      {item.eventStatus !== "cancelled" &&
                      item.startsAt &&
                      Date.parse(item.startsAt) > Date.now() ? (
                        <Badge variant="outline">Draft</Badge>
                      ) : null}
                    </div>
                  </div>
                </CardHeader>
                {item.eventStatus === "cancelled" ? (
                  <CardContent className="text-muted-foreground">This date was cancelled.</CardContent>
                ) : item.startsAt && Date.parse(item.startsAt) > Date.now() ? (
                  <CardContent className="text-muted-foreground">
                    This session hasn’t started yet, so this mark is a draft and isn’t counted.
                  </CardContent>
                ) : null}
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
