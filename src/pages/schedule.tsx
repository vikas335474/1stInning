import { useEffect, useState } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";
import { CalendarCard } from "@/components/calendar-card";
import { EmptyState, ErrorState, LoadingState } from "@/components/status";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError, type EventSummary, type Team } from "@/lib/api";
import { defaultEndLocal, defaultStartLocal, formatWhen, fromLocalInput } from "@/lib/datetime";
import { eventTypeLabel } from "../../shared/events";

type TeamContext = { team: Team; canManage: boolean };

type EventForm = {
  type: string;
  title: string;
  startsAt: string;
  endsAt: string;
  location: string;
  notes: string;
  weekly: boolean;
  untilAt: string;
  occurrenceCount: string;
};

function emptyForm(): EventForm {
  const startsAt = defaultStartLocal();
  return {
    type: "practice",
    title: "",
    startsAt,
    endsAt: defaultEndLocal(startsAt),
    location: "",
    notes: "",
    weekly: false,
    untilAt: "",
    occurrenceCount: "8",
  };
}

export function SchedulePage() {
  const { teamId } = useParams();
  const { team, canManage } = useOutletContext<TeamContext>();
  const [events, setEvents] = useState<EventSummary[] | null>(null);
  const [notices, setNotices] = useState<{ id: string; eventId: string; message: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [includePast, setIncludePast] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<EventForm>(emptyForm);
  const [pending, setPending] = useState(false);
  const [softLimit, setSoftLimit] = useState<string | null>(null);

  async function load() {
    if (!teamId) return;
    setError(null);
    try {
      const data = await api<{
        events: EventSummary[];
        notices: { id: string; eventId: string; message: string }[];
      }>(`/api/teams/${teamId}/events${includePast ? "?includePast=1" : ""}`);
      setEvents(data.events);
      setNotices(data.notices);
      const usage = await api<{ softLimitReached: boolean; eventsCreated: number; eventSoftLimit: number }>(
        `/api/usage/teams/${teamId}`,
      ).catch(() => null);
      setSoftLimit(
        usage?.softLimitReached
          ? `This team has ${usage.eventsCreated} events. The free plan still allows more; ${usage.eventSoftLimit} is only a soft tracking limit.`
          : null,
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load the schedule.");
    }
  }

  useEffect(() => {
    void load();
  }, [teamId, includePast]);

  const upcoming = events ?? [];

  async function createEvent(submit: React.FormEvent) {
    submit.preventDefault();
    if (!teamId) return;
    setPending(true);
    setError(null);
    try {
      const title = form.title.trim() || eventTypeLabel(form.type, team.sport);
      await api(`/api/teams/${teamId}/events`, {
        method: "POST",
        body: JSON.stringify({
          type: form.type,
          title,
          startsAt: fromLocalInput(form.startsAt),
          endsAt: fromLocalInput(form.endsAt),
          location: form.location,
          notes: form.notes,
          recurrence: form.weekly ? "weekly" : "none",
          untilAt: form.weekly && form.untilAt ? fromLocalInput(`${form.untilAt}T23:59`) : undefined,
          occurrenceCount:
            form.weekly && !form.untilAt ? Number.parseInt(form.occurrenceCount, 10) : undefined,
        }),
      });
      setDialogOpen(false);
      setForm(emptyForm());
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create the event.");
    } finally {
      setPending(false);
    }
  }

  if (error && !events) {
    return <ErrorState message={error} onRetry={() => void load()} />;
  }
  if (!events) {
    return <LoadingState label="Loading schedule…" />;
  }

  return (
    <div className="space-y-5">
      {error ? <ErrorState message={error} /> : null}
      {softLimit ? (
        <Alert>
          <AlertTitle>Usage note</AlertTitle>
          <AlertDescription>{softLimit}</AlertDescription>
        </Alert>
      ) : null}
      {notices.length > 0 ? (
        <Alert>
          <AlertTitle>RSVP reminder</AlertTitle>
          <AlertDescription>
            {notices.map((notice) => (
              <p key={notice.id}>
                {notice.message}{" "}
                <Link className="underline" to={`/teams/${team.id}/schedule/${notice.eventId}`}>
                  Open event
                </Link>
              </p>
            ))}
          </AlertDescription>
        </Alert>
      ) : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-heading text-xl font-semibold">Schedule</h2>
          <p className="text-sm text-muted-foreground">
            Upcoming {team.labels.practicePlural.toLowerCase()}, {team.labels.matchPlural.toLowerCase()}, and
            tournaments.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setIncludePast((value) => !value)}>
            {includePast ? "Show upcoming" : "Show past"}
          </Button>
          {canManage ? (
            <Button
              onClick={() => {
                setForm(emptyForm());
                setDialogOpen(true);
              }}
            >
              Add event
            </Button>
          ) : null}
        </div>
      </div>

      {upcoming.length === 0 ? (
        <EmptyState
          title="No events yet"
          body={
            canManage
              ? `Add a ${team.labels.practice.toLowerCase()} or ${team.labels.match.toLowerCase()} so the team can RSVP.`
              : "The coach has not added any upcoming events."
          }
          action={
            canManage ? (
              <Button
                onClick={() => {
                  setForm(emptyForm());
                  setDialogOpen(true);
                }}
              >
                Add event
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-3">
          {upcoming.map((event) => (
            <Link key={event.id} to={`/teams/${team.id}/schedule/${event.id}`}>
              <Card className="transition-colors hover:bg-muted/40" size="sm">
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <CardTitle>{event.title}</CardTitle>
                      <CardDescription>
                        {formatWhen(event.startsAt)}
                        {event.location ? ` · ${event.location}` : ""}
                      </CardDescription>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Badge variant="secondary">{event.typeLabel}</Badge>
                      {event.status === "cancelled" ? <Badge variant="destructive">Cancelled</Badge> : null}
                      {event.seriesId ? <Badge variant="outline">Weekly</Badge> : null}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                  {event.playerCounts.yes} of {event.rosterSize} player
                  {event.rosterSize === 1 ? "" : "s"} available · {event.playersNoReply} no reply · staff Yes{" "}
                  {event.staffCounts.yes}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <CalendarCard teamId={team.id} teamName={team.name} />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-md">
          <form onSubmit={(submit) => void createEvent(submit)}>
            <DialogHeader>
              <DialogTitle>Add event</DialogTitle>
              <DialogDescription>
                One-off events, or a weekly series with an end date or occurrence count. Each date can be RSVP’d
                separately.
              </DialogDescription>
            </DialogHeader>
            <div className="mt-4 space-y-3">
              <div className="space-y-2">
                <Label>Type</Label>
                <Select
                  value={form.type}
                  onValueChange={(value) => setForm({ ...form, type: String(value ?? "practice") })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {(value) => eventTypeLabel(String(value ?? "practice"), team.sport)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="practice">{team.labels.practice}</SelectItem>
                    <SelectItem value="match">{team.labels.match}</SelectItem>
                    <SelectItem value="tournament">Tournament</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="event-title">Title</Label>
                <Input
                  id="event-title"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder={eventTypeLabel(form.type, team.sport)}
                />
              </div>
              <div className="grid gap-3">
                <div className="space-y-2">
                  <Label htmlFor="event-start">Start</Label>
                  <Input
                    id="event-start"
                    type="datetime-local"
                    value={form.startsAt}
                    onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="event-end">End</Label>
                  <Input
                    id="event-end"
                    type="datetime-local"
                    value={form.endsAt}
                    onChange={(e) => setForm({ ...form, endsAt: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="event-location">Location</Label>
                <Input
                  id="event-location"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="Riverside Park, Field 2"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="event-notes">Notes</Label>
                <Textarea
                  id="event-notes"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.weekly}
                  onChange={(e) => setForm({ ...form, weekly: e.target.checked })}
                />
                Repeat weekly
              </label>
              {form.weekly ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="event-until">End date</Label>
                    <Input
                      id="event-until"
                      type="date"
                      value={form.untilAt}
                      onChange={(e) => setForm({ ...form, untilAt: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="event-count">Or occurrence count</Label>
                    <Input
                      id="event-count"
                      type="number"
                      min={1}
                      max={52}
                      value={form.occurrenceCount}
                      onChange={(e) => setForm({ ...form, occurrenceCount: e.target.value })}
                      disabled={Boolean(form.untilAt)}
                    />
                  </div>
                </div>
              ) : null}
            </div>
            <DialogFooter className="mt-4">
              <Button type="submit" disabled={pending}>
                {pending ? "Saving…" : "Save event"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
