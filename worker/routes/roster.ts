import { and, count, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { isInviteRole } from "../../shared/roles";
import { invites, playerGuardians, players, teamMembers, users } from "../db/schema";
import type { Env, PublicUser } from "../env";
import { getMembership, getTeam, membershipCanManage } from "../lib/access";
import { newId, randomToken, sha256Hex } from "../lib/crypto";
import { parseCsvRows } from "../lib/csv";
import { isLoopbackRequest, sendEmail } from "../lib/email";
import { getSessionUser } from "../lib/session";
import { addMs, nowIso } from "../lib/time";
import { setTeamMetric } from "../lib/usage";
import { publicPlayer, decodePhoto } from "../lib/player-view";
import { recordAdminEvent } from "../lib/site";
import { normalizeEmail, optionalEmail, optionalPhone, optionalString, readJson, requiredString } from "../lib/validate";

type AppEnv = { Bindings: Env; Variables: { user: PublicUser | null } };

export const rosterRoutes = new Hono<AppEnv>();

rosterRoutes.use("*", async (c, next) => {
  const user = await getSessionUser(c.env, c.req.raw);
  if (!user) {
    return c.json({ error: "Sign in to continue." }, 401);
  }
  c.set("user", user);
  await next();
});

async function requireMember(c: { env: Env; get: (key: "user") => PublicUser | null }, teamId: string) {
  const user = c.get("user");
  if (!user) {
    return { error: "Sign in to continue.", status: 401 as const };
  }
  const team = await getTeam(c.env, teamId);
  const membership = await getMembership(c.env, teamId, user.id);
  if (!team || !membership) {
    return { error: "Team not found.", status: 404 as const };
  }
  return { user, team, membership };
}

rosterRoutes.get("/:teamId/players", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  const db = drizzle(c.env.DB);
  const rows = await db
    .select()
    .from(players)
    .where(eq(players.teamId, access.team.id));
  const guardians = await db
    .select()
    .from(playerGuardians)
    .where(eq(playerGuardians.teamId, access.team.id));
  const canManage = membershipCanManage(access.membership);
  return c.json({
    players: rows.map((player) => ({
      ...publicPlayer(player, canManage),
      guardianUserIds: guardians
        .filter((row) => row.playerId === player.id)
        .map((row) => row.userId),
    })),
    canManage,
  });
});

rosterRoutes.post("/:teamId/players", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can change the roster." }, 403);
  }
  const body = await readJson(c.req.raw);
  const name = requiredString(body.name, 80);
  if (!name) {
    return c.json({ error: "Enter the player's name." }, 400);
  }
  const contact = readContact(body);
  if ("error" in contact) {
    return c.json({ error: contact.error }, 400);
  }
  const timestamp = nowIso();
  const player = {
    id: newId(),
    teamId: access.team.id,
    name,
    jerseyNumber: optionalString(body.jerseyNumber, 8),
    position: optionalString(body.position, 40),
    notes: optionalString(body.notes, 240),
    ...contact,
    photoData: null,
    photoType: null,
    userId: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  const db = drizzle(c.env.DB);
  await db.insert(players).values(player);
  const total = await db
    .select({ value: count() })
    .from(players)
    .where(eq(players.teamId, access.team.id))
    .get();
  await setTeamMetric(c.env, access.team.id, "roster_players", total?.value ?? 0);
  return c.json({ player: publicPlayer(player, true) }, 201);
});

// Map a CSV header cell to the player field it fills. Accepts the names the
// roster export writes plus a few common synonyms, so a file exported from
// 1stInning re-imports cleanly and a hand-made sheet still works.
const IMPORT_FIELDS: Record<string, string> = {
  name: "name",
  player: "name",
  player_name: "name",
  full_name: "name",
  jersey_number: "jerseyNumber",
  jersey: "jerseyNumber",
  number: "jerseyNumber",
  "jersey_#": "jerseyNumber",
  position: "position",
  pos: "position",
  email: "email",
  player_email: "email",
  phone: "phone",
  player_phone: "phone",
  mobile: "phone",
  address: "address",
  guardian_name: "guardianName",
  guardian: "guardianName",
  parent_name: "guardianName",
  parent: "guardianName",
  guardian_email: "guardianEmail",
  parent_email: "guardianEmail",
  guardian_phone: "guardianPhone",
  parent_phone: "guardianPhone",
  notes: "notes",
  note: "notes",
};

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, "_");
}

// The player fields a CSV column can be mapped to. Used to validate a
// caller-supplied column mapping and drive the mapping UI.
const IMPORT_FIELD_LIST = [
  "name",
  "jerseyNumber",
  "position",
  "email",
  "phone",
  "address",
  "guardianName",
  "guardianEmail",
  "guardianPhone",
  "notes",
] as const;
const IMPORT_FIELD_SET = new Set<string>(IMPORT_FIELD_LIST);

// Sanitize a caller-supplied mapping (one field name or null per column) so it
// lines up with the header row and only names fields we recognize.
function normalizeMapping(raw: unknown, columns: number): (string | null)[] | null {
  if (!Array.isArray(raw)) return null;
  const mapping: (string | null)[] = [];
  for (let i = 0; i < columns; i += 1) {
    const value = raw[i];
    mapping.push(typeof value === "string" && IMPORT_FIELD_SET.has(value) ? value : null);
  }
  return mapping;
}

type ImportValidRow = {
  row: number;
  name: string;
  values: {
    jerseyNumber: string | null;
    position: string | null;
    notes: string | null;
    email: string | null;
    phone: string | null;
    address: string | null;
    guardianName: string | null;
    guardianEmail: string | null;
    guardianPhone: string | null;
  };
  duplicate: boolean;
};
type ImportErrorRow = { row: number; message: string };

function dedupeKey(name: string, jerseyNumber: string | null | undefined): string {
  return `${name.trim().toLowerCase()}|${(jerseyNumber ?? "").trim().toLowerCase()}`;
}

function parseRoster(
  csv: string,
  existingKeys: Set<string>,
  override: (string | null)[] | null,
):
  | {
      valid: ImportValidRow[];
      errors: ImportErrorRow[];
      recognizedHeaders: string[];
      headers: string[];
      mapping: (string | null)[];
      total: number;
    }
  | { error: string } {
  const rows = parseCsvRows(csv);
  if (rows.length === 0) {
    return { error: "The file is empty." };
  }
  const rawHeaders = rows[0]!.map((cell) => (cell ?? "").trim());
  const header = rows[0]!.map(normalizeHeader);
  // When the caller supplies a mapping, it wins; otherwise auto-detect from
  // the header names. A caller may not map two columns to the same field.
  const auto = header.map((cell) => IMPORT_FIELDS[cell] ?? null);
  const mapped = override ?? auto;
  const usedFields = new Set<string>();
  for (let i = 0; i < mapped.length; i += 1) {
    const field = mapped[i];
    if (!field) continue;
    if (usedFields.has(field)) {
      return { error: `Two columns are mapped to "${field}". Map each field to at most one column.` };
    }
    usedFields.add(field);
  }
  if (!mapped.includes("name")) {
    return {
      error: override
        ? "Map one column to the player's name to import."
        : "The first row must be a header with at least a \"name\" column. Other columns such as jersey_number, position, email, and phone are optional.",
    };
  }
  const recognizedHeaders = rawHeaders.filter((_, index) => mapped[index]);
  const valid: ImportValidRow[] = [];
  const errors: ImportErrorRow[] = [];
  const seen = new Set(existingKeys);
  const dataRows = rows.slice(1);
  for (let index = 0; index < dataRows.length; index += 1) {
    const cells = dataRows[index]!;
    const rowNumber = index + 2; // 1-based, after the header
    const record: Record<string, unknown> = {};
    for (let col = 0; col < header.length; col += 1) {
      const field = mapped[col];
      if (!field) continue;
      record[field] = cells[col] ?? "";
    }
    const name = requiredString(record.name, 80);
    if (!name) {
      errors.push({ row: rowNumber, message: "Missing or too-long player name." });
      continue;
    }
    const contact = readContact(record);
    if ("error" in contact) {
      errors.push({ row: rowNumber, message: contact.error ?? "Invalid contact detail." });
      continue;
    }
    const jerseyNumber = optionalString(record.jerseyNumber, 8);
    const key = dedupeKey(name, jerseyNumber);
    const duplicate = seen.has(key);
    seen.add(key);
    valid.push({
      row: rowNumber,
      name,
      duplicate,
      values: {
        jerseyNumber,
        position: optionalString(record.position, 40),
        notes: optionalString(record.notes, 240),
        ...contact,
      },
    });
  }
  return { valid, errors, recognizedHeaders, headers: rawHeaders, mapping: mapped, total: dataRows.length };
}

rosterRoutes.post("/:teamId/players/import", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can change the roster." }, 403);
  }
  const body = await readJson(c.req.raw);
  const csv = typeof body.csv === "string" ? body.csv : "";
  if (!csv.trim()) {
    return c.json({ error: "Paste CSV text or choose a CSV file to import." }, 400);
  }
  if (csv.length > 1_000_000) {
    return c.json({ error: "That file is too large. Import up to about 1 MB at a time." }, 400);
  }
  const preview = body.preview === true;
  const skipDuplicates = body.skipDuplicates !== false;
  const db = drizzle(c.env.DB);
  const existing = await db.select().from(players).where(eq(players.teamId, access.team.id));
  const existingKeys = new Set(existing.map((row) => dedupeKey(row.name, row.jerseyNumber)));
  const headerColumns = parseCsvRows(csv)[0]?.length ?? 0;
  const override = normalizeMapping(body.mapping, headerColumns);
  const parsed = parseRoster(csv, existingKeys, override);
  if ("error" in parsed) {
    return c.json({ error: parsed.error }, 400);
  }
  const duplicateCount = parsed.valid.filter((row) => row.duplicate).length;
  const toAdd = skipDuplicates ? parsed.valid.filter((row) => !row.duplicate) : parsed.valid;
  const summary = {
    total: parsed.total,
    valid: parsed.valid.length,
    duplicates: duplicateCount,
    willAdd: toAdd.length,
    recognizedHeaders: parsed.recognizedHeaders,
    headers: parsed.headers,
    mapping: parsed.mapping,
    errors: parsed.errors,
  };
  if (preview) {
    return c.json({
      preview: {
        ...summary,
        sample: parsed.valid.slice(0, 8).map((row) => ({
          row: row.row,
          name: row.name,
          jerseyNumber: (row.values.jerseyNumber as string | null) ?? null,
          duplicate: row.duplicate,
        })),
      },
    });
  }
  const timestamp = nowIso();
  for (const row of toAdd) {
    const v = row.values;
    await db.insert(players).values({
      id: newId(),
      teamId: access.team.id,
      name: row.name,
      jerseyNumber: v.jerseyNumber,
      position: v.position,
      notes: v.notes,
      email: v.email,
      phone: v.phone,
      address: v.address,
      guardianName: v.guardianName,
      guardianEmail: v.guardianEmail,
      guardianPhone: v.guardianPhone,
      userId: null,
      photoData: null,
      photoType: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    });
  }
  const total = await db
    .select({ value: count() })
    .from(players)
    .where(eq(players.teamId, access.team.id))
    .get();
  await setTeamMetric(c.env, access.team.id, "roster_players", total?.value ?? 0);
  if (toAdd.length > 0) {
    await recordAdminEvent(
      c.env,
      "roster_import",
      `${access.team.name}: imported ${toAdd.length} player${toAdd.length === 1 ? "" : "s"} from CSV`,
    );
  }
  return c.json({ imported: { added: toAdd.length, ...summary } });
});

function readContact(body: Record<string, unknown>) {
  const email = optionalEmail(body.email);
  const guardianEmail = optionalEmail(body.guardianEmail);
  const phone = optionalPhone(body.phone);
  const guardianPhone = optionalPhone(body.guardianPhone);
  if (email === undefined || guardianEmail === undefined) {
    return { error: "Enter a valid email, or leave it blank." };
  }
  if (phone === undefined || guardianPhone === undefined) {
    return { error: "Enter a phone number with digits only, or leave it blank." };
  }
  return {
    email,
    phone,
    address: optionalString(body.address, 200),
    guardianName: optionalString(body.guardianName, 80),
    guardianEmail,
    guardianPhone,
  };
}

rosterRoutes.patch("/:teamId/players/:playerId", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can change the roster." }, 403);
  }
  const db = drizzle(c.env.DB);
  const existing = await db
    .select()
    .from(players)
    .where(and(eq(players.id, c.req.param("playerId")), eq(players.teamId, access.team.id)))
    .get();
  if (!existing) {
    return c.json({ error: "Player not found." }, 404);
  }
  const body = await readJson(c.req.raw);
  const name = body.name == null ? existing.name : requiredString(body.name, 80);
  if (!name) {
    return c.json({ error: "Enter the player's name." }, 400);
  }
  const contact = readContact({
    email: body.email === undefined ? existing.email : body.email,
    phone: body.phone === undefined ? existing.phone : body.phone,
    address: body.address === undefined ? existing.address : body.address,
    guardianName: body.guardianName === undefined ? existing.guardianName : body.guardianName,
    guardianEmail: body.guardianEmail === undefined ? existing.guardianEmail : body.guardianEmail,
    guardianPhone: body.guardianPhone === undefined ? existing.guardianPhone : body.guardianPhone,
  });
  if ("error" in contact) {
    return c.json({ error: contact.error }, 400);
  }
  const updated = {
    name,
    jerseyNumber:
      body.jerseyNumber === undefined ? existing.jerseyNumber : optionalString(body.jerseyNumber, 8),
    position: body.position === undefined ? existing.position : optionalString(body.position, 40),
    notes: body.notes === undefined ? existing.notes : optionalString(body.notes, 240),
    ...contact,
    updatedAt: nowIso(),
  };
  await db
    .update(players)
    .set(updated)
    .where(and(eq(players.id, existing.id), eq(players.teamId, access.team.id)));
  return c.json({ player: publicPlayer({ ...existing, ...updated }, true) });
});

rosterRoutes.get("/:teamId/players/:playerId/photo", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  const db = drizzle(c.env.DB);
  const player = await db
    .select()
    .from(players)
    .where(and(eq(players.id, c.req.param("playerId")), eq(players.teamId, access.team.id)))
    .get();
  if (!player?.photoData || !player.photoType) {
    return c.json({ error: "No photo for this player." }, 404);
  }
  const bytes = decodePhoto(player.photoData);
  if (!bytes) {
    return c.json({ error: "No photo for this player." }, 404);
  }
  const body = new Uint8Array(bytes.byteLength);
  body.set(bytes);
  return new Response(body, {
    headers: {
      "Content-Type": player.photoType,
      "Cache-Control": "private, max-age=60",
    },
  });
});

rosterRoutes.post("/:teamId/players/:playerId/photo", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can change the roster." }, 403);
  }
  const db = drizzle(c.env.DB);
  const existing = await db
    .select()
    .from(players)
    .where(and(eq(players.id, c.req.param("playerId")), eq(players.teamId, access.team.id)))
    .get();
  if (!existing) {
    return c.json({ error: "Player not found." }, 404);
  }
  const body = await readJson(c.req.raw);
  const contentType = typeof body.contentType === "string" ? body.contentType : "";
  const data = typeof body.data === "string" ? body.data.replace(/^data:[^;]+;base64,/, "") : "";
  if (!["image/jpeg", "image/png", "image/webp"].includes(contentType) || !data) {
    return c.json({ error: "Upload a JPEG, PNG, or WebP photo." }, 400);
  }
  const bytes = decodePhoto(data);
  if (!bytes || bytes.byteLength === 0 || bytes.byteLength > 180_000) {
    return c.json({ error: "Use a photo smaller than 180 KB." }, 400);
  }
  await db
    .update(players)
    .set({ photoData: data, photoType: contentType, updatedAt: nowIso() })
    .where(and(eq(players.id, existing.id), eq(players.teamId, access.team.id)));
  await recordAdminEvent(c.env, "player_photo", `${access.team.name}: photo saved for ${existing.name}`);
  return c.json({ ok: true, hasPhoto: true });
});

rosterRoutes.delete("/:teamId/players/:playerId/photo", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can change the roster." }, 403);
  }
  const db = drizzle(c.env.DB);
  await db
    .update(players)
    .set({ photoData: null, photoType: null, updatedAt: nowIso() })
    .where(and(eq(players.id, c.req.param("playerId")), eq(players.teamId, access.team.id)));
  return c.json({ ok: true });
});

rosterRoutes.delete("/:teamId/players/:playerId", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can change the roster." }, 403);
  }
  const db = drizzle(c.env.DB);
  const existing = await db
    .select()
    .from(players)
    .where(and(eq(players.id, c.req.param("playerId")), eq(players.teamId, access.team.id)))
    .get();
  if (!existing) {
    return c.json({ error: "Player not found." }, 404);
  }
  await db
    .delete(players)
    .where(and(eq(players.id, existing.id), eq(players.teamId, access.team.id)));
  const total = await db
    .select({ value: count() })
    .from(players)
    .where(eq(players.teamId, access.team.id))
    .get();
  await setTeamMetric(c.env, access.team.id, "roster_players", total?.value ?? 0);
  return c.json({ ok: true });
});

rosterRoutes.get("/:teamId/members", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  const db = drizzle(c.env.DB);
  const rows = await db
    .select({
      id: teamMembers.id,
      userId: teamMembers.userId,
      role: teamMembers.role,
      status: teamMembers.status,
      name: users.name,
      email: users.email,
    })
    .from(teamMembers)
    .innerJoin(users, eq(users.id, teamMembers.userId))
    .where(eq(teamMembers.teamId, access.team.id));
  return c.json({ members: rows, canManage: membershipCanManage(access.membership) });
});

rosterRoutes.get("/:teamId/invites", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can view invites." }, 403);
  }
  const db = drizzle(c.env.DB);
  const rows = await db.select().from(invites).where(eq(invites.teamId, access.team.id));
  return c.json({
    invites: rows.map((invite) => ({
      id: invite.id,
      email: invite.email,
      role: invite.role,
      expiresAt: invite.expiresAt,
      acceptedAt: invite.acceptedAt,
      createdAt: invite.createdAt,
    })),
  });
});

rosterRoutes.post("/:teamId/invites", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can send invites." }, 403);
  }
  const body = await readJson(c.req.raw);
  const role = typeof body.role === "string" ? body.role : "";
  if (!isInviteRole(role)) {
    return c.json({ error: "Choose a role: coach, parent, or player." }, 400);
  }
  const email = body.email ? normalizeEmail(body.email) : null;
  if (body.email && !email) {
    return c.json({ error: "Enter a valid email, or leave it blank for a shareable link." }, 400);
  }
  const playerId = optionalString(body.playerId, 80);
  const db = drizzle(c.env.DB);
  if (playerId) {
    const player = await db
      .select()
      .from(players)
      .where(and(eq(players.id, playerId), eq(players.teamId, access.team.id)))
      .get();
    if (!player) {
      return c.json({ error: "That player is not on this roster." }, 400);
    }
  }
  const token = randomToken();
  const timestamp = nowIso();
  const invite = {
    id: newId(),
    teamId: access.team.id,
    email,
    tokenHash: await sha256Hex(token),
    role,
    playerId,
    invitedBy: access.user.id,
    expiresAt: addMs(1000 * 60 * 60 * 24 * 14),
    acceptedAt: null,
    acceptedBy: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  await db.insert(invites).values(invite);
  const origin = new URL(c.req.url).origin;
  const inviteUrl = `${origin}/invite/${token}`;
  let delivered = false;
  if (email) {
    delivered = await sendEmail(c.env, {
      to: email,
      subject: `Join ${access.team.name} on 1stInning`,
      text: `You were invited to ${access.team.name} as ${role}. Open this link to join:\n\n${inviteUrl}`,
    });
    if (!delivered && isLoopbackRequest(c.req.raw)) {
      console.log(`[1stInning] Invite link for ${email}: ${inviteUrl}`);
    }
  }
  return c.json(
    {
      invite: {
        id: invite.id,
        email: invite.email,
        role: invite.role,
        expiresAt: invite.expiresAt,
      },
      inviteUrl,
      delivered,
      message: delivered
        ? "Invite email sent. You can also copy the link."
        : "Invite created. Copy the link and send it yourself.",
    },
    201,
  );
});
