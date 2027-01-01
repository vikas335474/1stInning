import { useEffect, useState } from "react";
import { ErrorState, LoadingState } from "@/components/status";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api";

type AdminPayload = {
  counts: { users: number; teams: number; players: number };
  settings: {
    teamCreationEnabled: boolean;
    freeTeamLimit: number;
    promotionEnabled: boolean;
    promotionTitle: string;
    promotionBody: string;
  };
  users: { id: string; email: string; name: string; createdAt: string }[];
  teams: { id: string; name: string; sport: string; suspendedAt: string | null; createdAt: string }[];
  events: { id: string; kind: string; detail: string; createdAt: string }[];
  adminRule: string;
};

export function AdminPage() {
  const [data, setData] = useState<AdminPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function load() {
    setError(null);
    try {
      setData(await api<AdminPayload>("/api/admin"));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load the admin page.");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function saveSettings(event: React.FormEvent) {
    event.preventDefault();
    if (!data) return;
    setPending(true);
    setError(null);
    setSaved(null);
    try {
      const savedSettings = await api<{ settings: AdminPayload["settings"] }>("/api/admin/settings", {
        method: "PATCH",
        body: JSON.stringify(data.settings),
      });
      setData({ ...data, settings: savedSettings.settings });
      setSaved("Settings saved.");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save settings.");
    } finally {
      setPending(false);
    }
  }

  async function toggleTeam(teamId: string, suspend: boolean) {
    setError(null);
    try {
      await api(`/api/admin/teams/${teamId}/suspend`, {
        method: "POST",
        body: JSON.stringify({ suspend }),
      });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not update that team.");
    }
  }

  async function saveNote(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    try {
      await api("/api/admin/note", { method: "POST", body: JSON.stringify({ detail: note }) });
      setNote("");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save that note.");
    } finally {
      setPending(false);
    }
  }

  if (error && !data) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!data) return <LoadingState label="Loading admin…" />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-semibold">Site admin</h1>
        <p className="text-sm text-muted-foreground">{data.adminRule}</p>
      </div>
      {error ? <ErrorState message={error} /> : null}
      {saved ? <p className="rounded-lg border bg-muted px-3 py-2 text-sm">{saved}</p> : null}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card size="sm">
          <CardHeader>
            <CardTitle>{data.counts.users}</CardTitle>
            <CardDescription>Accounts</CardDescription>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardTitle>{data.counts.teams}</CardTitle>
            <CardDescription>Teams</CardDescription>
          </CardHeader>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardTitle>{data.counts.players}</CardTitle>
            <CardDescription>Players</CardDescription>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Onboarding and promotion</CardTitle>
          <CardDescription>Pause new teams, change the free team limit, or show a site message.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-3" onSubmit={(event) => void saveSettings(event)}>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={data.settings.teamCreationEnabled}
                onChange={(event) =>
                  setData({
                    ...data,
                    settings: { ...data.settings, teamCreationEnabled: event.target.checked },
                  })
                }
              />
              Allow new teams
            </label>
            <div className="space-y-2">
              <Label htmlFor="team-limit">Free teams per account</Label>
              <Input
                id="team-limit"
                type="number"
                min={1}
                max={50}
                value={data.settings.freeTeamLimit}
                onChange={(event) =>
                  setData({
                    ...data,
                    settings: { ...data.settings, freeTeamLimit: Number(event.target.value) },
                  })
                }
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={data.settings.promotionEnabled}
                onChange={(event) =>
                  setData({
                    ...data,
                    settings: { ...data.settings, promotionEnabled: event.target.checked },
                  })
                }
              />
              Show promotion
            </label>
            <div className="space-y-2">
              <Label htmlFor="promo-title">Promotion title</Label>
              <Input
                id="promo-title"
                value={data.settings.promotionTitle}
                onChange={(event) =>
                  setData({
                    ...data,
                    settings: { ...data.settings, promotionTitle: event.target.value },
                  })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="promo-body">Promotion text</Label>
              <Textarea
                id="promo-body"
                value={data.settings.promotionBody}
                onChange={(event) =>
                  setData({
                    ...data,
                    settings: { ...data.settings, promotionBody: event.target.value },
                  })
                }
              />
            </div>
            <Button type="submit" disabled={pending}>
              Save settings
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Teams</CardTitle>
          <CardDescription>Pause a team to stop roster, schedule, and message changes.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {data.teams.length === 0 ? <p className="text-sm text-muted-foreground">No teams yet.</p> : null}
          {data.teams.map((team) => (
            <div key={team.id} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
              <div>
                <p className="font-medium">{team.name}</p>
                <p className="text-xs text-muted-foreground">
                  {team.sport}
                  {team.suspendedAt ? " · paused" : ""}
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void toggleTeam(team.id, !team.suspendedAt)}
              >
                {team.suspendedAt ? "Restore" : "Pause"}
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent accounts</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {data.users.map((user) => (
            <div key={user.id} className="rounded-lg border px-3 py-2">
              <p className="font-medium">{user.name}</p>
              <p className="text-xs text-muted-foreground">{user.email}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Activity log</CardTitle>
          <CardDescription>Sign-ups, failed confirmation email, team changes, and your notes.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <form className="space-y-2" onSubmit={(event) => void saveNote(event)}>
            <Label htmlFor="admin-note">Add a note</Label>
            <Textarea id="admin-note" value={note} onChange={(event) => setNote(event.target.value)} />
            <Button type="submit" disabled={pending || !note.trim()}>
              Save note
            </Button>
          </form>
          {data.events.length === 0 ? <p className="text-sm text-muted-foreground">No activity yet.</p> : null}
          {data.events.map((event) => (
            <div key={event.id} className="rounded-lg border px-3 py-2">
              <p className="text-sm font-medium">{event.kind}</p>
              <p className="text-sm text-muted-foreground">{event.detail}</p>
              <p className="text-xs text-muted-foreground">{event.createdAt}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
