import { useEffect, useState } from "react";
import { ErrorState } from "@/components/status";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api, ApiError, downloadFile, type CalendarInfo } from "@/lib/api";

export function CalendarCard({ teamId, teamName }: { teamId: string; teamName: string }) {
  const [info, setInfo] = useState<CalendarInfo | null>(null);
  const [subscribeUrl, setSubscribeUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function load() {
    setError(null);
    try {
      const data = await api<CalendarInfo>(`/api/teams/${teamId}/calendar`);
      setInfo(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load calendar export.");
    }
  }

  useEffect(() => {
    void load();
  }, [teamId]);

  async function download() {
    setPending(true);
    setError(null);
    try {
      const slug = teamName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      await downloadFile(`/api/teams/${teamId}/calendar.ics`, `${slug || "team"}-schedule.ics`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not download the calendar.");
    } finally {
      setPending(false);
    }
  }

  async function createLink() {
    setPending(true);
    setError(null);
    try {
      const data = await api<{ subscribeUrl: string }>(`/api/teams/${teamId}/calendar/subscribe`, {
        method: "POST",
      });
      setSubscribeUrl(data.subscribeUrl);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create a subscribe link.");
    } finally {
      setPending(false);
    }
  }

  async function rotateLink() {
    setPending(true);
    setError(null);
    try {
      const data = await api<{ subscribeUrl: string }>(
        `/api/teams/${teamId}/calendar/subscribe/rotate`,
        { method: "POST" },
      );
      setSubscribeUrl(data.subscribeUrl);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not rotate the subscribe link.");
    } finally {
      setPending(false);
    }
  }

  async function revokeLink() {
    setPending(true);
    setError(null);
    try {
      await api(`/api/teams/${teamId}/calendar/subscribe/revoke`, { method: "POST" });
      setSubscribeUrl(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not revoke the subscribe link.");
    } finally {
      setPending(false);
    }
  }

  if (!info && !error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Calendar</CardTitle>
          <CardDescription>Loading calendar export…</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Calendar</CardTitle>
        <CardDescription>
          Download this team’s schedule as an iCal file, or subscribe from Google Calendar with the
          same feed. A subscribe link only shows this team.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {error ? <ErrorState message={error} /> : null}
        <Button variant="outline" disabled={pending} onClick={() => void download()}>
          Download iCal file
        </Button>
        {info?.canManage ? (
          <div className="space-y-2">
            {info.subscribeActive ? (
              <p className="text-sm text-muted-foreground">
                A subscribe link is active. Rotate it to get a new URL and turn the old one off.
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                Create a subscribe URL if you want Google Calendar to refresh this team’s dates.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {!info.subscribeActive ? (
                <Button disabled={pending} onClick={() => void createLink()}>
                  Create subscribe link
                </Button>
              ) : (
                <>
                  <Button disabled={pending} onClick={() => void rotateLink()}>
                    Rotate subscribe link
                  </Button>
                  <Button variant="destructive" disabled={pending} onClick={() => void revokeLink()}>
                    Revoke subscribe link
                  </Button>
                </>
              )}
            </div>
          </div>
        ) : null}
        {subscribeUrl ? (
          <Alert>
            <AlertTitle>Subscribe URL</AlertTitle>
            <AlertDescription className="space-y-2">
              <p>Copy this into Google Calendar as “From URL”. It is shown once after create or rotate.</p>
              <Input readOnly value={subscribeUrl} />
            </AlertDescription>
          </Alert>
        ) : null}
      </CardContent>
    </Card>
  );
}
