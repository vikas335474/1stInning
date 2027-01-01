import { useEffect, useState } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";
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
import {
  api,
  ApiError,
  downloadFile,
  type Member,
  type Player,
  type RosterImportField,
  type RosterImportPreview,
  type RosterImportResult,
  type Team,
} from "@/lib/api";
import { fileToAvatar } from "@/lib/photo";
import { roleLabel, type TeamRole } from "../../shared/roles";
import { playerLabels } from "../../shared/players";

type TeamContext = { team: Team; canManage: boolean };

const IMPORT_FIELD_OPTIONS: { value: RosterImportField; label: string }[] = [
  { value: "name", label: "Player name" },
  { value: "jerseyNumber", label: "Jersey number" },
  { value: "position", label: "Position" },
  { value: "email", label: "Player email" },
  { value: "phone", label: "Player phone" },
  { value: "address", label: "Address" },
  { value: "guardianName", label: "Guardian name" },
  { value: "guardianEmail", label: "Guardian email" },
  { value: "guardianPhone", label: "Guardian phone" },
  { value: "notes", label: "Notes" },
];

const emptyForm = {
  name: "",
  jerseyNumber: "",
  position: "",
  notes: "",
  email: "",
  phone: "",
  address: "",
  guardianName: "",
  guardianEmail: "",
  guardianPhone: "",
};

export function RosterPage() {
  const { teamId } = useParams();
  const { team, canManage } = useOutletContext<TeamContext>();
  const [players, setPlayers] = useState<Player[] | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<Player | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [inviteRole, setInviteRole] = useState("parent");
  const [inviteEmail, setInviteEmail] = useState("");
  const [invitePlayerId, setInvitePlayerId] = useState("");
  const [linkPlayerId, setLinkPlayerId] = useState("");
  const [linkParentId, setLinkParentId] = useState("");
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [inviteMessage, setInviteMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [confirmInvite, setConfirmInvite] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importFileName, setImportFileName] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<RosterImportPreview["preview"] | null>(null);
  const [importResult, setImportResult] = useState<RosterImportResult["imported"] | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [importMapping, setImportMapping] = useState<(RosterImportField | null)[] | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  async function load() {
    if (!teamId) return;
    setError(null);
    try {
      const [playerData, memberData] = await Promise.all([
        api<{ players: Player[] }>(`/api/teams/${teamId}/players`),
        api<{ members: Member[] }>(`/api/teams/${teamId}/members`),
      ]);
      setPlayers(playerData.players);
      setMembers(memberData.members);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load the roster.");
    }
  }

  useEffect(() => {
    void load();
  }, [teamId]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setPhotoFile(null);
    setDialogOpen(true);
  }

  function openEdit(player: Player) {
    setEditing(player);
    setForm({
      name: player.name,
      jerseyNumber: player.jerseyNumber ?? "",
      position: player.position ?? "",
      notes: player.notes ?? "",
      email: player.email ?? "",
      phone: player.phone ?? "",
      address: player.address ?? "",
      guardianName: player.guardianName ?? "",
      guardianEmail: player.guardianEmail ?? "",
      guardianPhone: player.guardianPhone ?? "",
    });
    setPhotoFile(null);
    setDialogOpen(true);
  }

  async function savePlayer(event: React.FormEvent) {
    event.preventDefault();
    if (!teamId) return;
    setPending(true);
    setError(null);
    try {
      let playerId = editing?.id;
      if (editing) {
        await api(`/api/teams/${teamId}/players/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify(form),
        });
      } else {
        const created = await api<{ player: Player }>(`/api/teams/${teamId}/players`, {
          method: "POST",
          body: JSON.stringify(form),
        });
        playerId = created.player.id;
      }
      if (photoFile && playerId) {
        const photo = await fileToAvatar(photoFile);
        await api(`/api/teams/${teamId}/players/${playerId}/photo`, {
          method: "POST",
          body: JSON.stringify(photo),
        });
      }
      setDialogOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save the player.");
    } finally {
      setPending(false);
    }
  }

  async function removePlayer(player: Player) {
    if (!teamId) return;
    if (!confirm(`Remove ${player.name} from the roster?`)) return;
    try {
      await api(`/api/teams/${teamId}/players/${player.id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not remove the player.");
    }
  }

  async function linkParent(event: React.FormEvent) {
    event.preventDefault();
    if (!teamId || !linkPlayerId || !linkParentId) return;
    setPending(true);
    setError(null);
    try {
      await api(`/api/teams/${teamId}/players/${linkPlayerId}/guardians`, {
        method: "POST",
        body: JSON.stringify({ userId: linkParentId }),
      });
      setLinkPlayerId("");
      setLinkParentId("");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not link that parent.");
    } finally {
      setPending(false);
    }
  }

  function onInviteSubmit(event: React.FormEvent) {
    event.preventDefault();
    // When the invite is linked to a player, confirm the selected player first
    // so a same-name player is never invited by mistake.
    if (invitePlayerId) {
      setConfirmInvite(true);
      return;
    }
    void doCreateInvite();
  }

  async function doCreateInvite() {
    if (!teamId) return;
    setPending(true);
    setInviteUrl(null);
    try {
      const data = await api<{ inviteUrl: string; message: string }>(`/api/teams/${teamId}/invites`, {
        method: "POST",
        body: JSON.stringify({
          role: inviteRole,
          email: inviteEmail || undefined,
          playerId: invitePlayerId || undefined,
        }),
      });
      setInviteUrl(data.inviteUrl);
      setInviteMessage(data.message);
      setInviteEmail("");
      setInvitePlayerId("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create the invite.");
    } finally {
      setPending(false);
      setConfirmInvite(false);
    }
  }

  function openImport() {
    setImportText("");
    setImportFileName(null);
    setImportPreview(null);
    setImportResult(null);
    setImportError(null);
    setImportMapping(null);
    setSkipDuplicates(true);
    setImportOpen(true);
  }

  async function onImportFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setImportFileName(file.name);
    setImportResult(null);
    setImportPreview(null);
    try {
      setImportText(await file.text());
    } catch {
      setImportError("Could not read that file. Paste the CSV text instead.");
    }
  }

  async function runImportPreview(mapping?: (RosterImportField | null)[] | null) {
    if (!teamId || !importText.trim()) return;
    setImportBusy(true);
    setImportError(null);
    setImportResult(null);
    try {
      const data = await api<RosterImportPreview>(`/api/teams/${teamId}/players/import`, {
        method: "POST",
        body: JSON.stringify({ csv: importText, preview: true, skipDuplicates, mapping: mapping ?? undefined }),
      });
      setImportPreview(data.preview);
      setImportMapping(data.preview.mapping);
    } catch (err) {
      setImportError(err instanceof ApiError ? err.message : "Could not read that CSV.");
      setImportPreview(null);
    } finally {
      setImportBusy(false);
    }
  }

  // Re-map one column and re-check the preview so the coach sees the effect.
  function changeColumnMapping(columnIndex: number, field: RosterImportField | null) {
    const base = importMapping ?? importPreview?.mapping ?? [];
    const next = base.slice();
    next[columnIndex] = field;
    setImportMapping(next);
    void runImportPreview(next);
  }

  async function runImport() {
    if (!teamId || !importText.trim()) return;
    setImportBusy(true);
    setImportError(null);
    try {
      const data = await api<RosterImportResult>(`/api/teams/${teamId}/players/import`, {
        method: "POST",
        body: JSON.stringify({ csv: importText, skipDuplicates, mapping: importMapping ?? undefined }),
      });
      setImportResult(data.imported);
      setImportPreview(null);
      await load();
    } catch (err) {
      setImportError(err instanceof ApiError ? err.message : "Could not import the roster.");
    } finally {
      setImportBusy(false);
    }
  }

  if (error && !players) {
    return <ErrorState message={error} onRetry={() => void load()} />;
  }
  if (!players) {
    return <LoadingState label="Loading roster…" />;
  }

  const labelMap = playerLabels(players);
  const invitePlayerLabel = invitePlayerId ? labelMap.get(invitePlayerId) ?? "this player" : "this player";

  return (
    <div className="space-y-5">
      {error ? <ErrorState message={error} /> : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-heading text-xl font-semibold">Roster</h2>
          <p className="text-sm text-muted-foreground">
            Unlimited players. Add a photo, email, and phone so same-name players stay distinct and notices can reach a family that has not joined yet.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              if (!teamId) return;
              void downloadFile(`/api/teams/${teamId}/export/roster.csv`, `${team.name}-roster.csv`).catch(
                (err: unknown) => {
                  setError(err instanceof ApiError ? err.message : "Could not export the roster.");
                },
              );
            }}
          >
            Export CSV
          </Button>
          {canManage ? (
            <Button variant="outline" onClick={openImport}>
              Import CSV
            </Button>
          ) : null}
          {canManage ? <Button onClick={openCreate}>Add player</Button> : null}
        </div>
      </div>

      {players.length === 0 ? (
        <EmptyState
          title="No players yet"
          body={canManage ? "Add the first player, then invite parents with a link." : "The coach has not added players yet."}
          action={canManage ? <Button onClick={openCreate}>Add player</Button> : undefined}
        />
      ) : (
        <div className="grid gap-3">
          {players.map((player) => (
            <Card key={player.id} size="sm">
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    {player.hasPhoto ? (
                      <img
                        src={`/api/teams/${teamId}/players/${player.id}/photo?v=${encodeURIComponent(player.updatedAt ?? "")}`}
                        alt=""
                        className="size-12 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex size-12 items-center justify-center rounded-full bg-muted text-sm font-medium">
                        {player.name.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div>
                    <CardTitle>
                      {player.jerseyNumber
                        ? `#${player.jerseyNumber} ${player.name}`
                        : labelMap.get(player.id) ?? player.name}
                    </CardTitle>
                    <CardDescription>{player.position || "No position set"}</CardDescription>
                    </div>
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      nativeButton={false}
                      render={<Link to={`/teams/${teamId}/roster/${player.id}/attendance`} />}
                    >
                      Attendance
                    </Button>
                    {canManage ? (
                      <>
                        <Button size="sm" variant="outline" onClick={() => openEdit(player)}>
                          Edit
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => void removePlayer(player)}>
                          Remove
                        </Button>
                      </>
                    ) : null}
                  </div>
                </div>
              </CardHeader>
              {player.notes || player.email || player.phone || player.guardianEmail || player.guardianPhone || (player.guardianUserIds && player.guardianUserIds.length > 0) ? (
                <CardContent className="space-y-1 text-muted-foreground">
                  {player.notes ? <p>{player.notes}</p> : null}
                  {canManage && (player.email || player.phone) ? (
                    <p>
                      {player.email ? <a className="underline" href={`mailto:${player.email}`}>{player.email}</a> : null}
                      {player.email && player.phone ? " · " : null}
                      {player.phone ? <a className="underline" href={`tel:${player.phone}`}>{player.phone}</a> : null}
                    </p>
                  ) : null}
                  {canManage && (player.guardianName || player.guardianEmail || player.guardianPhone) ? (
                    <p>
                      Guardian {player.guardianName || "contact"}
                      {player.guardianEmail ? ` · ${player.guardianEmail}` : ""}
                      {player.guardianPhone ? ` · ${player.guardianPhone}` : ""}
                    </p>
                  ) : null}
                  {canManage && player.address ? <p>{player.address}</p> : null}
                  {player.guardianUserIds && player.guardianUserIds.length > 0 ? (
                    <p>
                      Linked parent:{" "}
                      {player.guardianUserIds
                        .map((userId) => members.find((member) => member.userId === userId)?.name ?? "Parent")
                        .join(", ")}
                    </p>
                  ) : null}
                </CardContent>
              ) : null}
            </Card>
          ))}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>People on this team</CardTitle>
          <CardDescription>Owners, coaches, parents, and players with accounts.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {members.map((member) => (
            <div key={member.id} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
              <div>
                <p className="font-medium">{member.name}</p>
                <p className="text-xs text-muted-foreground">{member.email}</p>
              </div>
              <Badge variant="outline">{roleLabel(member.role as TeamRole)}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>

      {canManage && members.some((member) => member.role === "parent") && players.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Link a parent to a player</CardTitle>
            <CardDescription>
              Linked parents can RSVP for that player. A parent invite can also carry the player link.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={(event) => void linkParent(event)}>
              <div className="space-y-2">
                <Label>Player</Label>
                <Select value={linkPlayerId} onValueChange={(value) => setLinkPlayerId(String(value ?? ""))}>
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {(value) => (value ? labelMap.get(String(value)) ?? "Choose a player" : "Choose a player")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {players.map((player) => (
                      <SelectItem key={player.id} value={player.id}>
                        {labelMap.get(player.id) ?? player.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Parent</Label>
                <Select value={linkParentId} onValueChange={(value) => setLinkParentId(String(value ?? ""))}>
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {(value) =>
                        members.find((member) => member.userId === value)?.name ?? "Choose a parent"
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {members
                      .filter((member) => member.role === "parent")
                      .map((member) => (
                        <SelectItem key={member.userId} value={member.userId}>
                          {member.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <Button type="submit" disabled={pending || !linkPlayerId || !linkParentId}>
                Link parent
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {canManage ? (
        <Card>
          <CardHeader>
            <CardTitle>Invite by link or email</CardTitle>
            <CardDescription>
              Create a shareable link. If email cannot be sent, copy the link from here.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={onInviteSubmit}>
              <div className="space-y-2">
                <Label>Role</Label>
                <Select value={inviteRole} onValueChange={(value) => setInviteRole(String(value ?? "parent"))}>
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {(value) =>
                        value === "coach"
                          ? "Coach / Manager"
                          : value === "player"
                            ? "Player"
                            : "Parent"
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="coach">Coach / Manager</SelectItem>
                    <SelectItem value="parent">Parent</SelectItem>
                    <SelectItem value="player">Player</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="invite-email">Email (optional)</Label>
                <Input
                  id="invite-email"
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="parent@example.com"
                />
              </div>
              {inviteRole !== "coach" && players.length > 0 ? (
                <div className="space-y-2">
                  <Label>Link to player (optional)</Label>
                  <Select
                    value={invitePlayerId || "none"}
                    onValueChange={(value) => setInvitePlayerId(value === "none" ? "" : String(value ?? ""))}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {(value) =>
                          value && value !== "none"
                            ? labelMap.get(String(value)) ?? "Player"
                            : "No player link"
                        }
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No player link</SelectItem>
                      {players.map((player) => (
                        <SelectItem key={player.id} value={player.id}>
                          {labelMap.get(player.id) ?? player.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : null}
              <Button type="submit" disabled={pending}>
                {pending ? "Creating invite…" : "Create invite"}
              </Button>
            </form>
            {inviteUrl ? (
              <Alert className="mt-4">
                <AlertTitle>Invite link</AlertTitle>
                <AlertDescription>
                  <p>{inviteMessage}</p>
                  <p className="mt-2 break-all">
                    <a className="underline" href={inviteUrl}>
                      {inviteUrl}
                    </a>
                  </p>
                </AlertDescription>
              </Alert>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Import roster from CSV</DialogTitle>
            <DialogDescription>
              The first row must be a header with at least a <strong>name</strong> column. Optional columns:
              jersey_number, position, email, phone, guardian_name, guardian_email, guardian_phone, address,
              notes. A file exported from this roster imports back cleanly.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 max-h-[60vh] space-y-3 overflow-y-auto pr-1">
            <div className="space-y-2">
              <Label htmlFor="import-file">Choose a CSV file</Label>
              <Input id="import-file" type="file" accept=".csv,text/csv" onChange={(event) => void onImportFile(event)} />
              {importFileName ? (
                <p className="text-xs text-muted-foreground">Loaded {importFileName}. Edit below if needed.</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="import-text">Or paste CSV</Label>
              <Textarea
                id="import-text"
                value={importText}
                onChange={(e) => {
                  setImportText(e.target.value);
                  setImportPreview(null);
                  setImportResult(null);
                }}
                rows={6}
                placeholder={"name,jersey_number,position\nMaya Chen,7,Forward\nAlex Kim,12,Midfield"}
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={skipDuplicates}
                onChange={(e) => {
                  setSkipDuplicates(e.target.checked);
                  setImportPreview(null);
                }}
              />
              Skip players already on the roster (same name and jersey)
            </label>
            {importPreview && importPreview.headers.length > 0 ? (
              <div className="space-y-2 rounded-md border p-3">
                <p className="text-sm font-medium">Match your columns</p>
                <p className="text-xs text-muted-foreground">
                  We matched the columns we recognized. Set any that say “Don’t import” to the right field.
                </p>
                <div className="space-y-1.5">
                  {importPreview.headers.map((heading, index) => (
                    <div key={index} className="flex items-center gap-2 text-sm">
                      <span className="w-2/5 truncate" title={heading || `Column ${index + 1}`}>
                        {heading || `Column ${index + 1}`}
                      </span>
                      <select
                        className="flex-1 rounded-md border bg-background px-2 py-1 text-sm"
                        value={importPreview.mapping[index] ?? ""}
                        disabled={importBusy}
                        onChange={(e) =>
                          changeColumnMapping(index, e.target.value ? (e.target.value as RosterImportField) : null)
                        }
                      >
                        <option value="">Don’t import</option>
                        {IMPORT_FIELD_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            {importError ? <ErrorState message={importError} /> : null}
            {importPreview ? (
              <Alert>
                <AlertTitle>Ready to import</AlertTitle>
                <AlertDescription className="space-y-1">
                  <p>
                    {importPreview.willAdd} player{importPreview.willAdd === 1 ? "" : "s"} will be added
                    {importPreview.duplicates > 0
                      ? `, ${importPreview.duplicates} duplicate${importPreview.duplicates === 1 ? "" : "s"} ${skipDuplicates ? "skipped" : "included"}`
                      : ""}
                    {importPreview.errors.length > 0
                      ? `, ${importPreview.errors.length} row${importPreview.errors.length === 1 ? "" : "s"} with problems`
                      : ""}
                    .
                  </p>
                  {importPreview.errors.length > 0 ? (
                    <ul className="list-disc pl-5 text-xs">
                      {importPreview.errors.slice(0, 5).map((row) => (
                        <li key={row.row}>
                          Row {row.row}: {row.message}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </AlertDescription>
              </Alert>
            ) : null}
            {importResult ? (
              <Alert>
                <AlertTitle>Imported</AlertTitle>
                <AlertDescription>
                  Added {importResult.added} player{importResult.added === 1 ? "" : "s"}.
                  {importResult.duplicates > 0
                    ? ` ${importResult.duplicates} duplicate${importResult.duplicates === 1 ? "" : "s"} skipped.`
                    : ""}
                  {importResult.errors.length > 0
                    ? ` ${importResult.errors.length} row${importResult.errors.length === 1 ? "" : "s"} skipped for problems.`
                    : ""}
                </AlertDescription>
              </Alert>
            ) : null}
          </div>
          <DialogFooter className="mt-4">
            {importResult ? (
              <Button onClick={() => setImportOpen(false)}>Done</Button>
            ) : importPreview && importPreview.willAdd > 0 ? (
              <>
                <Button variant="outline" onClick={() => setImportPreview(null)} disabled={importBusy}>
                  Back
                </Button>
                <Button onClick={() => void runImport()} disabled={importBusy}>
                  {importBusy ? "Importing…" : `Import ${importPreview.willAdd} player${importPreview.willAdd === 1 ? "" : "s"}`}
                </Button>
              </>
            ) : (
              <Button onClick={() => void runImportPreview()} disabled={importBusy || !importText.trim()}>
                {importBusy ? "Checking…" : "Preview import"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmInvite} onOpenChange={setConfirmInvite}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm the player</DialogTitle>
            <DialogDescription>
              This {inviteRole === "coach" ? "coach" : inviteRole} invite will be linked to{" "}
              <strong>{invitePlayerLabel}</strong>
              {inviteEmail ? ` and emailed to ${inviteEmail}` : ""}. Is that the right player?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setConfirmInvite(false)} disabled={pending}>
              Cancel
            </Button>
            <Button onClick={() => void doCreateInvite()} disabled={pending}>
              {pending ? "Creating invite…" : "Create invite"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <form onSubmit={(event) => void savePlayer(event)}>
            <DialogHeader>
              <DialogTitle>{editing ? "Edit player" : "Add player"}</DialogTitle>
              <DialogDescription>
                Name is required. Photo, email, phone, guardian contact, and address are optional. Notices email the player and guardian when those addresses are filled in. Phone numbers are for you to call or text. The app does not send SMS.
              </DialogDescription>
            </DialogHeader>
            <div className="mt-4 max-h-[60vh] space-y-3 overflow-y-auto pr-1">
              <div className="space-y-2">
                <Label htmlFor="player-name">Name</Label>
                <Input id="player-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="player-photo">Photo</Label>
                <Input
                  id="player-photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => setPhotoFile(event.target.files?.[0] ?? null)}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="player-email">Player email</Label>
                  <Input id="player-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="player-phone">Player phone</Label>
                  <Input id="player-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="guardian-name">Guardian name</Label>
                <Input id="guardian-name" value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="guardian-email">Guardian email</Label>
                  <Input id="guardian-email" type="email" value={form.guardianEmail} onChange={(e) => setForm({ ...form, guardianEmail: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="guardian-phone">Guardian phone</Label>
                  <Input id="guardian-phone" value={form.guardianPhone} onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="player-address">Address</Label>
                <Input id="player-address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="jersey">Jersey</Label>
                  <Input id="jersey" value={form.jerseyNumber} onChange={(e) => setForm({ ...form, jerseyNumber: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="position">Position</Label>
                  <Input id="position" value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea id="notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </div>
            </div>
            <DialogFooter className="mt-4">
              <Button type="submit" disabled={pending}>
                {pending ? "Saving…" : "Save player"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
