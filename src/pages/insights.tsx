import { useEffect, useState } from "react";
import { useOutletContext, useParams } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState } from "@/components/status";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { api, ApiError, downloadFile, type InsightsPayload, type Team } from "@/lib/api";

type TeamContext = { team: Team; canManage: boolean };

function rateLabel(rate: number | null) {
  return rate == null ? "No marks yet" : `${rate}%`;
}

export function InsightsPage() {
  const { teamId } = useParams();
  const { team, canManage } = useOutletContext<TeamContext>();
  const [insights, setInsights] = useState<InsightsPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    if (!teamId) return;
    setError(null);
    try {
      const data = await api<{ insights: InsightsPayload }>(`/api/teams/${teamId}/insights`);
      setInsights(data.insights);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load insights.");
    }
  }

  useEffect(() => {
    void load();
  }, [teamId]);

  if (error && !insights) {
    return <ErrorState message={error} onRetry={() => void load()} />;
  }
  if (!insights) {
    return <LoadingState label="Loading insights…" />;
  }

  return (
    <div className="space-y-5">
      {error ? <ErrorState message={error} /> : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-heading text-xl font-semibold">Insights</h2>
          <p className="text-sm text-muted-foreground">
            Attendance and a simple weekly summary for {team.name}. Present and late count as attended.
            Excused marks stay out of the rate.
          </p>
        </div>
        {canManage ? (
          <Button
            variant="outline"
            onClick={() => {
              if (!teamId) return;
              void downloadFile(
                `/api/teams/${teamId}/export/attendance.csv`,
                `${team.name}-attendance.csv`,
              ).catch((err: unknown) => {
                setError(err instanceof ApiError ? err.message : "Could not export attendance.");
              });
            }}
          >
            Export attendance CSV
          </Button>
        ) : null}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>This week</CardTitle>
          <CardDescription>A plain-language note from recorded attendance.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-base">{insights.weeklySummary}</p>
        </CardContent>
      </Card>

      {!insights.hasAttendance ? (
        <EmptyState
          title="No attendance recorded yet"
          body={`Mark attendance on past ${insights.practiceLabel.toLowerCase()} and ${insights.matchLabel.toLowerCase()} dates, then come back for rates and playing-time stand-ins.`}
        />
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Attendance rate</CardTitle>
              <CardDescription>Share of recorded sessions each player attended.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {insights.players.map((player) => (
                <div
                  key={player.playerId}
                  className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2"
                >
                  <div>
                    <p className="font-medium">{player.label}</p>
                    <p className="text-xs text-muted-foreground">
                      {player.attended} attended · {player.missed} missed
                      {player.excused ? ` · ${player.excused} excused` : ""}
                    </p>
                  </div>
                  <Badge variant="secondary">{rateLabel(player.attendanceRate)}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Most and least {insights.matchLabel.toLowerCase()} attendance</CardTitle>
              <CardDescription>{insights.playingTimeNote}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!insights.hasMatchAttendance ? (
                <p className="text-sm text-muted-foreground">
                  No {insights.matchLabel.toLowerCase()} attendance has been recorded yet.
                </p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="mb-2 text-sm font-medium">Most</p>
                    {insights.mostPlayed.map((player) => (
                      <p key={player.playerId} className="text-sm">
                        {player.label} · {player.matchAppearances}{" "}
                        {player.matchAppearances === 1 ? "appearance" : "appearances"}
                      </p>
                    ))}
                  </div>
                  <div>
                    <p className="mb-2 text-sm font-medium">Least</p>
                    {insights.leastPlayed.map((player) => (
                      <p key={player.playerId} className="text-sm">
                        {player.label} · {player.matchAppearances}{" "}
                        {player.matchAppearances === 1 ? "appearance" : "appearances"}
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
