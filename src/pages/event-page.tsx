import { useEffect, useState } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";
import { ErrorState, LoadingState } from "@/components/status";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  api,
  ApiError,
  type CopyMode,
  type CopyPreview,
  type CopyResult,
  type EventComment,
  type EventDetail,
  type Team,
} from "@/lib/api";
import { formatWhen, fromLocalInput, toLocalInput } from "@/lib/datetime";
import { ATTENDANCE_STATUSES, eventTypeLabel, RSVP_STATUSES } from "../../shared/events";

type TeamContext = { team: Team; canManage: boolean };

function rsvpLabel(status: string) {
  if (status === "yes") return "Yes";
  if (status === "no") return "No";
  return "Maybe";
}

function attendanceLabel(status: string) {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function EventPage() {
  const { teamId, eventId } = useParams();
  const { team } = useOutletContext<TeamContext>();
  const [detail, setDetail] = useState<EventDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [playerNotes, setPlayerNotes] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [copyPreview, setCopyPreview] = useState<CopyPreview["preview"] | null>(null);
  const [copyUndo, setCopyUndo] = useState<CopyResult["undo"] | null>(null);
  const [copyBusy, setCopyBusy] = useState(false);
  const [comments, setComments] = useState<EventComment[] | null>(null);
  const [commentBody, setCommentBody] = useState("");
  const [commentError, setCommentError] = useState<string | null>(null);
  const [commentPending, setCommentPending] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    type: "practice",
    title: "",
    startsAt: "",
    endsAt: "",
    location: "",
    notes: "",
    scope: "occurrence",
  });

  async function load() {
    if (!teamId || !eventId) return;
    setError(null);
    try {
      const data = await api<EventDetail>(`/api/teams/${teamId}/events/${eventId}`);
      setDetail(data);
      setNote(data.myRsvp?.note ?? "");
      setEditForm({
        type: data.event.type ?? "practice",
        title: data.event.title ?? "",
        startsAt: toLocalInput(data.event.startsAt),
        endsAt: toLocalInput(data.event.endsAt),
        location: data.event.location ?? "",
        notes: data.event.notes ?? "",
        scope: "occurrence",
      });
      const commentData = await api<{ comments: EventComment[] }>(
        `/api/teams/${teamId}/events/${eventId}/comments`,
      );
      setComments(commentData.comments);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load this event.");
    }
  }

  useEffect(() => {
    void load();
  }, [teamId, eventId]);

  function displayedPlayerNote(playerId: string): string {
    return playerNotes[playerId] ?? detail?.players.find((p) => p.playerId === playerId)?.rsvp?.note ?? "";
  }

  async function submitRsvp(status: string, playerId?: string, noteOverride?: string) {
    if (!teamId || !eventId) return;
    setPending(true);
    setError(null);
    // Always send the note currently shown for this respondent so a status
    // change never wipes a saved note, and an explicit save can clear it.
    const noteValue = noteOverride ?? (playerId ? displayedPlayerNote(playerId) : note);
    try {
      const data = await api<EventDetail>(`/api/teams/${teamId}/events/${eventId}/rsvp`, {
        method: "PUT",
        body: JSON.stringify({ status, note: noteValue, playerId }),
      });
      setDetail(data);
      if (playerId) {
        setPlayerNotes((current) => {
          const next = { ...current };
          delete next[playerId];
          return next;
        });
      } else {
        setNote(data.myRsvp?.note ?? "");
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save the RSVP.");
    } finally {
      setPending(false);
    }
  }

  async function saveSelfNote() {
    const status = detail?.myRsvp?.status;
    if (!status) {
      setError("Choose Yes, No, or Maybe first, then save your note.");
      return;
    }
    await submitRsvp(status);
  }

  async function savePlayerNote(playerId: string) {
    const status = detail?.players.find((p) => p.playerId === playerId)?.rsvp?.status ?? null;
    if (!status) {
      setError("Set this player’s RSVP first, then save the note.");
      return;
    }
    await submitRsvp(status, playerId);
  }

  const selfNoteDirty = (detail?.myRsvp?.note ?? "") !== note;

  function playerNoteDirty(playerId: string): boolean {
    return playerNotes[playerId] !== undefined &&
      playerNotes[playerId] !== (detail?.players.find((p) => p.playerId === playerId)?.rsvp?.note ?? "");
  }

  async function saveEdit(submit: React.FormEvent) {
    submit.preventDefault();
    if (!teamId || !eventId) return;
    setPending(true);
    setError(null);
    try {
      const data = await api<EventDetail>(`/api/teams/${teamId}/events/${eventId}`, {
        method: "PATCH",
        body: JSON.stringify({
          type: editForm.type,
          title: editForm.title,
          startsAt: fromLocalInput(editForm.startsAt),
          endsAt: fromLocalInput(editForm.endsAt),
          location: editForm.location,
          notes: editForm.notes,
          scope: editForm.scope,
        }),
      });
      setDetail(data);
      setEditing(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not update the event.");
    } finally {
      setPending(false);
    }
  }

  async function cancelEvent() {
    if (!teamId || !eventId || !detail) return;
    if (!confirm(`Cancel ${detail.event.title}? This occurrence will stay on the schedule as cancelled.`)) {
      return;
    }
    try {
      const data = await api<EventDetail>(`/api/teams/${teamId}/events/${eventId}/cancel`, {
        method: "POST",
      });
      setDetail(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not cancel the event.");
    }
  }

  async function remind() {
    if (!teamId || !eventId) return;
    setPending(true);
    try {
      const data = await api<EventDetail>(`/api/teams/${teamId}/events/${eventId}/reminders`, {
        method: "POST",
      });
      setDetail(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not send reminders.");
    } finally {
      setPending(false);
    }
  }

  async function markAttendance(playerId: string, status: string | null) {
    if (!teamId || !eventId) return;
    try {
      const data = await api<EventDetail>(`/api/teams/${teamId}/events/${eventId}/attendance`, {
        method: "PUT",
        body: JSON.stringify({ marks: [{ playerId, status }] }),
      });
      setDetail(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save attendance.");
    }
  }

  async function postComment(submit: React.FormEvent) {
    submit.preventDefault();
    if (!teamId || !eventId) return;
    setCommentPending(true);
    setCommentError(null);
    try {
      await api(`/api/teams/${teamId}/events/${eventId}/comments`, {
        method: "POST",
        body: JSON.stringify({ body: commentBody }),
      });
      setCommentBody("");
      const commentData = await api<{ comments: EventComment[] }>(
        `/api/teams/${teamId}/events/${eventId}/comments`,
      );
      setComments(commentData.comments);
    } catch (err) {
      setCommentError(err instanceof ApiError ? err.message : "Could not post the comment.");
    } finally {
      setCommentPending(false);
    }
  }

  async function previewCopy(mode: CopyMode) {
    if (!teamId || !eventId) return;
    setCopyBusy(true);
    setError(null);
    setNotice(null);
    setCopyUndo(null);
    try {
      const data = await api<CopyPreview>(`/api/teams/${teamId}/events/${eventId}/attendance/copy-rsvp`, {
        method: "POST",
        body: JSON.stringify({ mode, preview: true }),
      });
      setCopyPreview(data.preview);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not preview the copy.");
    } finally {
      setCopyBusy(false);
    }
  }

  async function applyCopy(mode: CopyMode) {
    if (!teamId || !eventId) return;
    setCopyBusy(true);
    setError(null);
    try {
      const data = await api<EventDetail>(`/api/teams/${teamId}/events/${eventId}/attendance/copy-rsvp`, {
        method: "POST",
        body: JSON.stringify({ mode }),
      });
      setDetail(data);
      setCopyPreview(null);
      const result = data.copy;
      setCopyUndo(result && result.undo.length > 0 ? result.undo : null);
      const added = result?.added ?? 0;
      const changed = result?.changed ?? 0;
      const kept = result?.keptManual ?? 0;
      setNotice(
        mode === "overwrite"
          ? `Filled ${added} and replaced ${changed} mark${changed === 1 ? "" : "s"} from RSVPs. Maybe and no-response stayed unmarked.`
          : `Filled ${added} unmarked player${added === 1 ? "" : "s"} from RSVPs${kept > 0 ? `, kept ${kept} manual mark${kept === 1 ? "" : "s"}` : ""}. Maybe and no-response stayed unmarked.`,
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not copy attendance from RSVPs.");
    } finally {
      setCopyBusy(false);
    }
  }

  async function undoCopy() {
    if (!teamId || !eventId || !copyUndo) return;
    setCopyBusy(true);
    setError(null);
    try {
      const data = await api<EventDetail>(`/api/teams/${teamId}/events/${eventId}/attendance`, {
        method: "PUT",
        body: JSON.stringify({ marks: copyUndo }),
      });
      setDetail(data);
      setCopyUndo(null);
      setNotice("Reverted the last copy. Earlier marks are back.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not undo the copy.");
    } finally {
      setCopyBusy(false);
    }
  }

  if (error && !detail) {
    return <ErrorState message={error} onRetry={() => void load()} />;
  }
  if (!detail) {
    return <LoadingState label="Loading event…" />;
  }

  const cancelled = detail.event.status === "cancelled";
  const started =
    Boolean(detail.event.startsAt) && Date.parse(detail.event.startsAt as string) <= Date.now();
  const draftSession = !cancelled && !started;
  const info = detail.reminderInfo;
  const channelText =
    info && info.channels.length
      ? info.channels.map((channel) => (channel === "in_app" ? "in-app notice" : "email")).join(" + ")
      : "";
  const remindReason =
    info?.reason === "past"
      ? "This session has already started, so RSVP reminders are off."
      : info?.reason === "none"
        ? "Everyone reachable has already responded, so there is no one to remind."
        : info?.reason === "cancelled"
          ? "This date is cancelled."
          : null;

  return (
    <div className="space-y-5">
      {error ? <ErrorState message={error} /> : null}
      <p className="text-sm text-muted-foreground">
        <Link className="underline" to={`/teams/${team.id}/schedule`}>
          Schedule
        </Link>
      </p>
      {detail.notices.map((notice) => (
        <Alert key={notice.id}>
          <AlertTitle>RSVP reminder</AlertTitle>
          <AlertDescription>{notice.message}</AlertDescription>
        </Alert>
      ))}
      {detail.reminder ? (
        <Alert>
          <AlertTitle>
            {detail.reminder.skipped ? "Reminder skipped" : detail.reminder.stored > 0 ? "Reminders sent" : "Nothing to send"}
          </AlertTitle>
          <AlertDescription>{detail.reminder.message}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle>{detail.event.title}</CardTitle>
              <CardDescription>
                {formatWhen(detail.event.startsAt)} – {formatWhen(detail.event.endsAt)}
                {detail.event.location ? ` · ${detail.event.location}` : ""}
              </CardDescription>
            </div>
            <div className="flex flex-col items-end gap-1">
              <Badge variant="secondary">{detail.event.typeLabel}</Badge>
              {cancelled ? <Badge variant="destructive">Cancelled</Badge> : null}
              {detail.event.seriesId ? <Badge variant="outline">Weekly series</Badge> : null}
            </div>
          </div>
        </CardHeader>
        {detail.event.notes ? <CardContent>{detail.event.notes}</CardContent> : null}
      </Card>

      {detail.canManage && !cancelled ? (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setEditing((value) => !value)}>
            {editing ? "Close editor" : "Edit event"}
          </Button>
          <Button variant="destructive" onClick={() => void cancelEvent()}>
            Cancel this date
          </Button>
        </div>
      ) : null}

      {detail.canManage ? (
        <Card>
          <CardHeader className="gap-1">
            <CardTitle>Roll call</CardTitle>
            <CardDescription>
              Tap a status for each player. Copy from RSVP fills unmarked players only; overwriting is a
              separate, confirmed step.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="sticky top-0 z-10 space-y-3 bg-background pb-2">
              {draftSession ? (
                <Alert>
                  <AlertTitle>This session hasn’t started yet</AlertTitle>
                  <AlertDescription>
                    Marks you make now are a draft. They don’t count toward rates, rankings, or exports until{" "}
                    {formatWhen(detail.event.startsAt)}.
                  </AlertDescription>
                </Alert>
              ) : null}
              {notice ? (
                <Alert>
                  <AlertTitle>Attendance updated</AlertTitle>
                  <AlertDescription className="flex flex-wrap items-center gap-2">
                    <span>{notice}</span>
                    {copyUndo ? (
                      <Button size="sm" variant="outline" disabled={copyBusy} onClick={() => void undoCopy()}>
                        Undo copy
                      </Button>
                    ) : null}
                  </AlertDescription>
                </Alert>
              ) : null}
              {copyPreview ? (
                <Alert>
                  <AlertTitle>Preview copy from RSVP</AlertTitle>
                  <AlertDescription className="space-y-2">
                    <p>
                      {copyPreview.willAdd} unmarked player{copyPreview.willAdd === 1 ? "" : "s"} would be filled.
                      {copyPreview.willKeepManual > 0
                        ? ` ${copyPreview.willKeepManual} existing manual mark${copyPreview.willKeepManual === 1 ? "" : "s"} would be kept.`
                        : ""}
                      {copyPreview.mode === "overwrite" && copyPreview.willChange > 0
                        ? ` ${copyPreview.willChange} existing mark${copyPreview.willChange === 1 ? "" : "s"} would be replaced.`
                        : ""}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" disabled={copyBusy} onClick={() => void applyCopy(copyPreview.mode)}>
                        {copyPreview.mode === "overwrite"
                          ? `Replace and fill (${copyPreview.willAdd + copyPreview.willChange})`
                          : `Fill unmarked (${copyPreview.willAdd})`}
                      </Button>
                      <Button size="sm" variant="ghost" disabled={copyBusy} onClick={() => setCopyPreview(null)}>
                        Cancel
                      </Button>
                    </div>
                  </AlertDescription>
                </Alert>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" disabled={copyBusy} onClick={() => void previewCopy("fill")}>
                  Copy from RSVP (fill unmarked)
                </Button>
                <Button variant="ghost" size="sm" disabled={copyBusy} onClick={() => void previewCopy("overwrite")}>
                  Overwrite from RSVP…
                </Button>
              </div>
            </div>
            {detail.players.length === 0 ? (
              <p className="text-sm text-muted-foreground">Add players on the roster to take the register.</p>
            ) : (
              <div className="divide-y rounded-lg border">
                {detail.players.map((player) => (
                  <div
                    key={player.playerId}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="truncate font-medium">{player.playerLabel}</span>
                      <Badge variant={player.attendance ? "secondary" : "outline"} className="shrink-0">
                        {player.attendance ? attendanceLabel(player.attendance) : "—"}
                      </Badge>
                    </div>
                    <div
                      role="group"
                      aria-label={`Attendance for ${player.playerLabel}`}
                      className="flex flex-wrap gap-1"
                    >
                      {ATTENDANCE_STATUSES.map((status) => (
                        <Button
                          key={status}
                          size="sm"
                          variant={player.attendance === status ? "default" : "outline"}
                          aria-label={`Mark ${player.playerLabel} ${attendanceLabel(status)}`}
                          aria-pressed={player.attendance === status}
                          className="focus-visible:ring-2 focus-visible:ring-ring"
                          onClick={() => void markAttendance(player.playerId, status)}
                        >
                          {attendanceLabel(status)}
                        </Button>
                      ))}
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Clear the mark for ${player.playerLabel}`}
                        className="focus-visible:ring-2 focus-visible:ring-ring"
                        onClick={() => void markAttendance(player.playerId, null)}
                      >
                        Clear
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {editing && detail.canManage ? (
        <Card>
          <CardHeader>
            <CardTitle>Edit event</CardTitle>
            <CardDescription>
              Change this date, or update the title, type, location, and notes for this date and later dates in
              the series. Start and end times stay per occurrence.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={(submit) => void saveEdit(submit)}>
              <div className="space-y-2">
                <Label>Type</Label>
                <Select
                  value={editForm.type}
                  onValueChange={(value) => setEditForm({ ...editForm, type: String(value ?? "practice") })}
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
                <Label htmlFor="edit-title">Title</Label>
                <Input
                  id="edit-title"
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  required
                />
              </div>
              {editForm.scope === "occurrence" ? (
                <div className="grid gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="edit-start">Start</Label>
                    <Input
                      id="edit-start"
                      type="datetime-local"
                      value={editForm.startsAt}
                      onChange={(e) => setEditForm({ ...editForm, startsAt: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-end">End</Label>
                    <Input
                      id="edit-end"
                      type="datetime-local"
                      value={editForm.endsAt}
                      onChange={(e) => setEditForm({ ...editForm, endsAt: e.target.value })}
                      required
                    />
                  </div>
                </div>
              ) : null}
              <div className="space-y-2">
                <Label htmlFor="edit-location">Location</Label>
                <Input
                  id="edit-location"
                  value={editForm.location}
                  onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-notes">Notes</Label>
                <Textarea
                  id="edit-notes"
                  value={editForm.notes}
                  onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                />
              </div>
              {detail.event.seriesId ? (
                <div className="space-y-2">
                  <Label>Apply to</Label>
                  <Select
                    value={editForm.scope}
                    onValueChange={(value) =>
                      setEditForm({ ...editForm, scope: String(value ?? "occurrence") })
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {(value) => (value === "series" ? "This date and later dates" : "This date only")}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="occurrence">This date only</SelectItem>
                      <SelectItem value="series">This date and later dates</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              ) : null}
              <Button type="submit" disabled={pending}>
                {pending ? "Saving…" : "Save changes"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>RSVP</CardTitle>
          <CardDescription>
            {detail.event.playerCounts.yes} of {detail.event.rosterSize} player
            {detail.event.rosterSize === 1 ? "" : "s"} available · {detail.event.playersNoReply} no reply.
            Staff: Yes {detail.event.staffCounts.yes} · No {detail.event.staffCounts.no} · Maybe{" "}
            {detail.event.staffCounts.maybe}.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!cancelled ? (
            <div className="space-y-2">
              <p className="text-sm font-medium">Your availability</p>
              <div className="flex flex-wrap gap-2">
                {RSVP_STATUSES.map((status) => (
                  <Button
                    key={status}
                    variant={detail.myRsvp?.status === status ? "default" : "outline"}
                    disabled={pending}
                    onClick={() => void submitRsvp(status)}
                  >
                    {rsvpLabel(status)}
                  </Button>
                ))}
              </div>
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional note, such as arriving late"
              />
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" disabled={pending || !selfNoteDirty} onClick={() => void saveSelfNote()}>
                  Save note
                </Button>
                <span className="text-xs text-muted-foreground">
                  {!detail.myRsvp?.status
                    ? "Pick Yes, No, or Maybe to save a note."
                    : selfNoteDirty
                      ? "Unsaved note"
                      : "Note saved"}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">RSVP is closed because this date was cancelled.</p>
          )}

          {!cancelled
            ? detail.players
                .filter((player) => player.canRsvp || detail.canManage)
                .map((player) => (
              <div key={player.playerId} className="space-y-2 rounded-lg border p-3">
                <p className="text-sm font-medium">
                  {player.canRsvp ? `RSVP for ${player.playerLabel}` : `Record RSVP for ${player.playerLabel}`}
                </p>
                <div className="flex flex-wrap gap-2">
                  {RSVP_STATUSES.map((status) => (
                    <Button
                      key={status}
                      size="sm"
                      variant={player.rsvp?.status === status ? "default" : "outline"}
                      disabled={pending || cancelled}
                      onClick={() => void submitRsvp(status, player.playerId)}
                    >
                      {rsvpLabel(status)}
                    </Button>
                  ))}
                </div>
                <Input
                  value={playerNotes[player.playerId] ?? player.rsvp?.note ?? ""}
                  onChange={(e) =>
                    setPlayerNotes({ ...playerNotes, [player.playerId]: e.target.value })
                  }
                  placeholder="Optional note for this player"
                />
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pending || !player.rsvp?.status || !playerNoteDirty(player.playerId)}
                    onClick={() => void savePlayerNote(player.playerId)}
                  >
                    Save note
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    {!player.rsvp?.status
                      ? "Set an RSVP to save a note."
                      : playerNoteDirty(player.playerId)
                        ? "Unsaved note"
                        : "Note saved"}
                  </span>
                </div>
              </div>
                ))
            : null}
        </CardContent>
      </Card>

      {detail.canManage ? (
        <Card>
          <CardHeader>
            <CardTitle>Who has not responded</CardTitle>
            <CardDescription>Players and team members without an RSVP for this date.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {detail.unanswered.players.length === 0 && detail.unanswered.members.length === 0 ? (
              <p className="text-sm text-muted-foreground">Everyone has responded.</p>
            ) : (
              <>
                {detail.unanswered.players.map((player) => (
                  <p key={player.id} className="text-sm">
                    {player.label} · player
                  </p>
                ))}
                {detail.unanswered.members.map((member) => (
                  <p key={member.userId} className="text-sm">
                    {member.name} · {member.role}
                  </p>
                ))}
              </>
            )}
            {!cancelled ? (
              <div className="space-y-1">
                <Button
                  variant="outline"
                  disabled={pending || !info?.canRemind}
                  onClick={() => void remind()}
                >
                  {info && info.canRemind
                    ? `Remind ${info.reachableCount} ${info.reachableCount === 1 ? "person" : "people"}${channelText ? ` by ${channelText}` : ""}`
                    : "Remind people who have not responded"}
                </Button>
                {remindReason ? (
                  <p className="text-xs text-muted-foreground">{remindReason}</p>
                ) : info && info.canRemind ? (
                  <p className="text-xs text-muted-foreground">
                    Sends to {info.reachableCount} recipient{info.reachableCount === 1 ? "" : "s"} who still
                    owe an RSVP. Repeated clicks within a minute are ignored.
                  </p>
                ) : null}
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Player RSVPs</CardTitle>
          <CardDescription>One RSVP per player for this occurrence.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {detail.players.length === 0 ? (
            <p className="text-sm text-muted-foreground">Add players on the roster to collect RSVPs.</p>
          ) : (
            detail.players.map((player) => (
              <div key={player.playerId} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
                <div>
                  <p className="font-medium">{player.playerLabel}</p>
                  {player.rsvp?.note ? (
                    <p className="text-xs text-muted-foreground">{player.rsvp.note}</p>
                  ) : null}
                </div>
                <Badge variant={player.rsvp ? "secondary" : "outline"}>
                  {player.rsvp?.status ? rsvpLabel(player.rsvp.status) : "No response"}
                </Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Comments</CardTitle>
          <CardDescription>Team members can leave a note on this date. Refresh happens after you post.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {commentError ? <ErrorState message={commentError} /> : null}
          {comments == null ? (
            <p className="text-sm text-muted-foreground">Loading comments…</p>
          ) : comments.length === 0 ? (
            <p className="text-sm text-muted-foreground">No comments yet. Add the first note for this date.</p>
          ) : (
            comments.map((comment) => (
              <div key={comment.id} className="rounded-lg border px-3 py-2">
                <p className="text-sm font-medium">
                  {comment.authorName} · {formatWhen(comment.createdAt)}
                </p>
                <p className="mt-1 text-sm">{comment.body}</p>
              </div>
            ))
          )}
          <form className="space-y-2" onSubmit={(submit) => void postComment(submit)}>
            <Label htmlFor="event-comment">Add a comment</Label>
            <Textarea
              id="event-comment"
              value={commentBody}
              onChange={(e) => setCommentBody(e.target.value)}
              placeholder="Carpool, kit, or arrival notes"
              required
            />
            <Button type="submit" disabled={commentPending}>
              {commentPending ? "Posting…" : "Post comment"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
