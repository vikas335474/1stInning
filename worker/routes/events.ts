import { and, eq, gte, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import {
  eventTypeLabel,
  isAttendanceStatus,
  isEventType,
  isRsvpStatus,
  MAX_SERIES_OCCURRENCES,
  playerRespondentKey,
  selfRespondentKey,
} from "../../shared/events";
import { inferEventType, isWeeklySeries, parseIcs, type IcsEvent } from "../lib/ics-import";
import { sportLabels } from "../../shared/sports";
import { playerLabels } from "../../shared/players";
import {
  attendance,
  eventSeries,
  events,
  playerGuardians,
  players,
  rsvpReminders,
  rsvps,
  teamMembers,
  users,
} from "../db/schema";
import type { Env, PublicUser } from "../env";
import { getMembership, getTeam, membershipCanManage } from "../lib/access";
import { newId } from "../lib/crypto";
import { sendEmail } from "../lib/email";
import { notifyTeam, notifyUser } from "../lib/notify";
import { incrementTeamMetric } from "../lib/usage";
import { linkedPlayerIds, userCanRsvpForPlayer } from "../lib/guardians";
import { parseIso, parseOccurrenceCount, weeklyOccurrenceStarts } from "../lib/recurrence";
import { getSessionUser } from "../lib/session";
import { hasStarted, nowIso } from "../lib/time";
import { optionalString, readJson, requiredString } from "../lib/validate";

type AppEnv = { Bindings: Env; Variables: { user: PublicUser | null } };

export const eventRoutes = new Hono<AppEnv>();

eventRoutes.use("*", async (c, next) => {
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

type Tally = { yes: number; no: number; maybe: number };
type SplitCounts = { players: Tally; staff: Tally };

function emptySplit(): SplitCounts {
  return { players: { yes: 0, no: 0, maybe: 0 }, staff: { yes: 0, no: 0, maybe: 0 } };
}

function serializeEvent(
  event: typeof events.$inferSelect,
  sport: string,
  split?: SplitCounts,
  rosterSize = 0,
) {
  const counts = split ?? emptySplit();
  // Players and staff are tallied separately so "available players" reads
  // correctly and a member who is also a player (or two guardians of one
  // player) cannot inflate the player headcount.
  const total = {
    yes: counts.players.yes + counts.staff.yes,
    no: counts.players.no + counts.staff.no,
    maybe: counts.players.maybe + counts.staff.maybe,
  };
  const playersAnswered = counts.players.yes + counts.players.no + counts.players.maybe;
  return {
    id: event.id,
    teamId: event.teamId,
    seriesId: event.seriesId,
    type: event.type,
    typeLabel: eventTypeLabel(event.type ?? "", sport),
    title: event.title,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    location: event.location,
    notes: event.notes,
    status: event.status,
    occurrenceIndex: event.occurrenceIndex,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
    counts: total,
    playerCounts: counts.players,
    staffCounts: counts.staff,
    rosterSize,
    playersNoReply: Math.max(rosterSize - playersAnswered, 0),
  };
}

async function loadEvent(env: Env, teamId: string, eventId: string) {
  const db = drizzle(env.DB);
  return db
    .select()
    .from(events)
    .where(and(eq(events.id, eventId), eq(events.teamId, teamId)))
    .get();
}

async function rsvpCounts(env: Env, eventIds: string[]) {
  const map = new Map<string, SplitCounts>();
  for (const id of eventIds) {
    map.set(id, emptySplit());
  }
  if (eventIds.length === 0) {
    return map;
  }
  const db = drizzle(env.DB);
  const rows = await db.select().from(rsvps).where(inArray(rsvps.eventId, eventIds));
  for (const row of rows) {
    if (!row.eventId || !row.status || !isRsvpStatus(row.status)) continue;
    const counts = map.get(row.eventId);
    if (!counts) continue;
    // A player RSVP (respondent key "player:<id>") counts toward the player
    // headcount; a member's own RSVP ("user:<id>") counts as staff. The unique
    // (event, respondent) index means one row per player, so two guardians of
    // the same player cannot double-count.
    const bucket = row.respondentKey?.startsWith("player:") ? counts.players : counts.staff;
    bucket[row.status] += 1;
  }
  return map;
}

eventRoutes.get("/:teamId/events", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  const includePast = c.req.query("includePast") === "1";
  const db = drizzle(c.env.DB);
  const cutoff = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString();
  const rows = includePast
    ? await db.select().from(events).where(eq(events.teamId, access.team.id))
    : await db
        .select()
        .from(events)
        .where(and(eq(events.teamId, access.team.id), gte(events.startsAt, cutoff)));
  rows.sort((a, b) => String(a.startsAt).localeCompare(String(b.startsAt)));
  const rosterSize = (await db.select().from(players).where(eq(players.teamId, access.team.id))).length;
  const counts = await rsvpCounts(
    c.env,
    rows.map((row) => row.id),
  );
  const reminderRows = await db
    .select()
    .from(rsvpReminders)
    .where(
      and(
        eq(rsvpReminders.teamId, access.team.id),
        eq(rsvpReminders.recipientUserId, access.user.id),
        eq(rsvpReminders.status, "open"),
      ),
    );
  return c.json({
    events: rows.map((row) => serializeEvent(row, access.team.sport, counts.get(row.id), rosterSize)),
    canManage: membershipCanManage(access.membership),
    labels: sportLabels(access.team.sport),
    notices: reminderRows.map((row) => ({
      id: row.id,
      eventId: row.eventId,
      message: row.message,
      dueAt: row.dueAt,
    })),
  });
});

eventRoutes.post("/:teamId/events", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can create events." }, 403);
  }
  const body = await readJson(c.req.raw);
  const type = typeof body.type === "string" ? body.type : "";
  const title = requiredString(body.title, 80);
  const startsAt = parseIso(body.startsAt);
  const endsAt = parseIso(body.endsAt);
  const location = optionalString(body.location, 120);
  const notes = optionalString(body.notes, 500);
  if (!isEventType(type) || !title || !startsAt || !endsAt) {
    return c.json({ error: "Enter a type, title, start, and end for the event." }, 400);
  }
  if (Date.parse(endsAt) <= Date.parse(startsAt)) {
    return c.json({ error: "The end time must be after the start time." }, 400);
  }

  const recurrence = body.recurrence === "weekly" ? "weekly" : "none";
  const untilAt = body.untilAt == null || body.untilAt === "" ? null : parseIso(body.untilAt);
  const occurrenceCount = parseOccurrenceCount(body.occurrenceCount);
  if (body.untilAt && !untilAt) {
    return c.json({ error: "Enter a valid end date for the weekly series." }, 400);
  }
  if (body.occurrenceCount != null && body.occurrenceCount !== "" && occurrenceCount == null) {
    return c.json({ error: "Occurrence count must be a whole number from 1 to 52." }, 400);
  }
  if (recurrence === "weekly" && !untilAt && occurrenceCount == null) {
    return c.json({ error: "Weekly events need an end date or an occurrence count." }, 400);
  }

  const timestamp = nowIso();
  const db = drizzle(c.env.DB);
  const duration = Date.parse(endsAt) - Date.parse(startsAt);
  const starts =
    recurrence === "weekly"
      ? weeklyOccurrenceStarts(startsAt, untilAt, occurrenceCount)
      : [startsAt];
  if (starts.length === 0) {
    return c.json({ error: "That weekly series does not produce any dates." }, 400);
  }

  let seriesId: string | null = null;
  if (recurrence === "weekly") {
    seriesId = newId();
    await db.insert(eventSeries).values({
      id: seriesId,
      teamId: access.team.id,
      type,
      title,
      location,
      notes,
      startsAt,
      endsAt,
      recurrence: "weekly",
      untilAt,
      occurrenceCount: occurrenceCount ?? starts.length,
      createdAt: timestamp,
      updatedAt: timestamp,
    });
  }

  const created = [];
  for (let index = 0; index < starts.length; index += 1) {
    const occurrenceStart = starts[index]!;
    const occurrenceEnd = new Date(Date.parse(occurrenceStart) + duration).toISOString();
    const event = {
      id: newId(),
      teamId: access.team.id,
      seriesId,
      type,
      title,
      startsAt: occurrenceStart,
      endsAt: occurrenceEnd,
      location,
      notes,
      status: "scheduled",
      occurrenceIndex: recurrence === "weekly" ? index : null,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    await db.insert(events).values(event);
    created.push(event);
  }

  await incrementTeamMetric(c.env, access.team.id, "events_created", created.length);
  const first = created[0]!;
  await notifyTeam(c.env, {
    teamId: access.team.id,
    kind: "event",
    title: `New ${title} on ${access.team.name}`,
    body: `${title} is on the schedule. Please RSVP.`,
    href: `/teams/${access.team.id}/schedule/${first.id}`,
    exceptUserId: access.user.id,
  });

  return c.json(
    {
      event: serializeEvent(created[0]!, access.team.sport),
      events: created.map((row) => serializeEvent(row, access.team.sport)),
      seriesId,
    },
    201,
  );
});

const DEFAULT_EVENT_MINUTES = 90;
const MAX_IMPORT_EVENTS = 500;

function validTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

type PlannedItem = {
  kind: "series" | "single";
  type: string;
  title: string;
  location: string | null;
  notes: string | null;
  startsAt: string;
  duration: number;
  starts: string[]; // one entry for a single, many for a series
  untilAt: string | null;
  recurrenceDropped: boolean;
  floating: boolean;
};

// Turn parsed ICS events into a plan of weekly series and one-off events that
// fits 1stInning's schedule model.
function planScheduleImport(icsEvents: IcsEvent[], defaultType: string | null): {
  items: PlannedItem[];
  totalEvents: number;
  floatingCount: number;
  droppedRecurrence: number;
} {
  const items: PlannedItem[] = [];
  let totalEvents = 0;
  let floatingCount = 0;
  let droppedRecurrence = 0;
  for (const ev of icsEvents) {
    if (!ev.start) continue;
    const startMs = Date.parse(ev.start);
    if (Number.isNaN(startMs)) continue;
    const endMs = ev.end ? Date.parse(ev.end) : NaN;
    const duration =
      !Number.isNaN(endMs) && endMs > startMs ? endMs - startMs : DEFAULT_EVENT_MINUTES * 60 * 1000;
    const type = defaultType ?? inferEventType(ev.summary);
    const title = (ev.summary ?? eventTypeTitleFallback(type)).slice(0, 80);
    const location = ev.location ? ev.location.slice(0, 120) : null;
    const notes = ev.description ? ev.description.slice(0, 500) : null;
    if (ev.floatingTime) floatingCount += 1;

    if (isWeeklySeries(ev.recurrence)) {
      const starts = weeklyOccurrenceStarts(ev.start, ev.recurrence!.until, ev.recurrence!.count);
      if (starts.length > 1) {
        items.push({
          kind: "series",
          type,
          title,
          location,
          notes,
          startsAt: ev.start,
          duration,
          starts,
          untilAt: ev.recurrence!.until,
          recurrenceDropped: false,
          floating: ev.floatingTime,
        });
        totalEvents += starts.length;
        continue;
      }
    }
    const recurrenceDropped = ev.recurrence != null;
    if (recurrenceDropped) droppedRecurrence += 1;
    items.push({
      kind: "single",
      type,
      title,
      location,
      notes,
      startsAt: ev.start,
      duration,
      starts: [ev.start],
      untilAt: null,
      recurrenceDropped,
      floating: ev.floatingTime,
    });
    totalEvents += 1;
  }
  return { items, totalEvents, floatingCount, droppedRecurrence };
}

function eventTypeTitleFallback(type: string): string {
  if (type === "match") return "Match";
  if (type === "tournament") return "Tournament";
  return "Practice";
}

eventRoutes.post("/:teamId/events/import", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can add to the schedule." }, 403);
  }
  const body = await readJson(c.req.raw);
  const ics = typeof body.ics === "string" ? body.ics : "";
  if (!ics.trim()) {
    return c.json({ error: "Choose a calendar (.ics) file or paste its contents to import." }, 400);
  }
  if (ics.length > 2_000_000) {
    return c.json({ error: "That calendar file is too large. Import up to about 2 MB at a time." }, 400);
  }
  const requestedTz = typeof body.timeZone === "string" ? body.timeZone.trim() : "";
  const fallbackTz = requestedTz && validTimeZone(requestedTz) ? requestedTz : "UTC";
  const defaultType =
    typeof body.defaultType === "string" && isEventType(body.defaultType) ? body.defaultType : null;
  const preview = body.preview === true;

  const parsed = parseIcs(ics, fallbackTz);
  if (parsed.events.length === 0) {
    return c.json({ error: "No events were found in that calendar file." }, 400);
  }
  const plan = planScheduleImport(parsed.events, defaultType);
  if (plan.items.length === 0) {
    return c.json({ error: "No events in that file had a readable start time." }, 400);
  }

  const seriesCount = plan.items.filter((item) => item.kind === "series").length;
  const singleCount = plan.items.filter((item) => item.kind === "single").length;
  const summary = {
    sources: parsed.events.length,
    series: seriesCount,
    singles: singleCount,
    totalEvents: plan.totalEvents,
    floating: plan.floatingCount,
    droppedRecurrence: plan.droppedRecurrence,
    skipped: parsed.skipped,
    fallbackTimeZone: fallbackTz,
    calendarName: parsed.calendarName,
  };

  if (preview) {
    return c.json({
      preview: {
        ...summary,
        tooMany: plan.totalEvents > MAX_IMPORT_EVENTS,
        sample: plan.items.slice(0, 12).map((item) => ({
          kind: item.kind,
          type: item.type,
          title: item.title,
          startsAt: item.startsAt,
          endsAt: new Date(Date.parse(item.startsAt) + item.duration).toISOString(),
          occurrences: item.starts.length,
          location: item.location,
          recurrenceDropped: item.recurrenceDropped,
          floating: item.floating,
        })),
      },
    });
  }

  if (plan.totalEvents > MAX_IMPORT_EVENTS) {
    return c.json(
      {
        error: `That file would create ${plan.totalEvents} events. Import up to ${MAX_IMPORT_EVENTS} at a time — trim the calendar or its date range.`,
      },
      400,
    );
  }

  const timestamp = nowIso();
  const db = drizzle(c.env.DB);
  let seriesCreated = 0;
  let eventsCreated = 0;
  for (const item of plan.items) {
    let seriesId: string | null = null;
    if (item.kind === "series") {
      seriesId = newId();
      await db.insert(eventSeries).values({
        id: seriesId,
        teamId: access.team.id,
        type: item.type,
        title: item.title,
        location: item.location,
        notes: item.notes,
        startsAt: item.startsAt,
        endsAt: new Date(Date.parse(item.startsAt) + item.duration).toISOString(),
        recurrence: "weekly",
        untilAt: item.untilAt,
        occurrenceCount: Math.min(item.starts.length, MAX_SERIES_OCCURRENCES),
        createdAt: timestamp,
        updatedAt: timestamp,
      });
      seriesCreated += 1;
    }
    for (let index = 0; index < item.starts.length; index += 1) {
      const occurrenceStart = item.starts[index]!;
      const occurrenceEnd = new Date(Date.parse(occurrenceStart) + item.duration).toISOString();
      await db.insert(events).values({
        id: newId(),
        teamId: access.team.id,
        seriesId,
        type: item.type,
        title: item.title,
        startsAt: occurrenceStart,
        endsAt: occurrenceEnd,
        location: item.location,
        notes: item.notes,
        status: "scheduled",
        occurrenceIndex: seriesId ? index : null,
        createdAt: timestamp,
        updatedAt: timestamp,
      });
      eventsCreated += 1;
    }
  }
  await incrementTeamMetric(c.env, access.team.id, "events_created", eventsCreated);
  return c.json({ imported: { ...summary, seriesCreated, eventsCreated } });
});

type ReminderRecipient = { userId: string; email: string | null; playerId: string | null };
type ReminderTargets = {
  userRecipients: ReminderRecipient[];
  rosterEmails: { email: string; playerId: string }[];
  reachableCount: number;
  channels: string[];
};

// Work out who a reminder can still reach for this event. A reminder targets
// members who have not responded (in-app, plus email when we have an address)
// and roster email addresses on file that no member account already covers.
// Used both to preview the send in event detail and to send it, so the count a
// coach sees is exactly who gets contacted.
function computeReminderTargets(input: {
  selfUserId: string;
  roster: (typeof players.$inferSelect)[];
  members: { userId: string; email: string | null }[];
  rsvpRows: (typeof rsvps.$inferSelect)[];
  guardians: (typeof playerGuardians.$inferSelect)[];
}): ReminderTargets {
  const respondedPlayers = new Set(
    input.rsvpRows.filter((row) => row.playerId).map((row) => row.playerId),
  );
  const respondedUsers = new Set(
    input.rsvpRows.filter((row) => row.respondentKey?.startsWith("user:")).map((row) => row.userId),
  );
  const userRecipients = new Map<string, ReminderRecipient>();
  for (const member of input.members) {
    if (member.userId === input.selfUserId) continue;
    if (!respondedUsers.has(member.userId)) {
      userRecipients.set(member.userId, { userId: member.userId, email: member.email ?? null, playerId: null });
    }
  }
  for (const player of input.roster) {
    if (respondedPlayers.has(player.id)) continue;
    const linkedUsers = [
      player.userId,
      ...input.guardians.filter((row) => row.playerId === player.id).map((row) => row.userId),
    ].filter((value): value is string => Boolean(value));
    for (const userId of linkedUsers) {
      if (userId === input.selfUserId) continue;
      const member = input.members.find((row) => row.userId === userId);
      if (!member) continue;
      userRecipients.set(userId, { userId, email: member.email ?? null, playerId: player.id });
    }
  }
  const emailedAddresses = new Set(
    [...userRecipients.values()]
      .map((recipient) => recipient.email?.toLowerCase())
      .filter((value): value is string => Boolean(value)),
  );
  const rosterEmails: { email: string; playerId: string }[] = [];
  for (const player of input.roster) {
    if (respondedPlayers.has(player.id)) continue;
    for (const address of [player.email, player.guardianEmail]) {
      const email = address?.trim().toLowerCase();
      if (!email || emailedAddresses.has(email)) continue;
      emailedAddresses.add(email);
      rosterEmails.push({ email, playerId: player.id });
    }
  }
  const recipients = [...userRecipients.values()];
  const channels: string[] = [];
  if (recipients.length > 0) channels.push("in_app");
  if (recipients.some((recipient) => recipient.email) || rosterEmails.length > 0) channels.push("email");
  return {
    userRecipients: recipients,
    rosterEmails,
    reachableCount: recipients.length + rosterEmails.length,
    channels,
  };
}

async function latestReminderAt(env: Env, eventId: string): Promise<string | null> {
  const db = drizzle(env.DB);
  const rows = await db.select().from(rsvpReminders).where(eq(rsvpReminders.eventId, eventId));
  let latest: string | null = null;
  for (const row of rows) {
    if (!latest || String(row.createdAt) > latest) latest = row.createdAt;
  }
  return latest;
}

async function eventDetail(
  env: Env,
  access: {
    user: PublicUser;
    team: NonNullable<Awaited<ReturnType<typeof getTeam>>>;
    membership: { role: string };
  },
  eventId: string,
) {
  const event = await loadEvent(env, access.team.id, eventId);
  if (!event) {
    return null;
  }
  const db = drizzle(env.DB);
  const roster = await db.select().from(players).where(eq(players.teamId, access.team.id));
  const members = await db
    .select({
      userId: teamMembers.userId,
      role: teamMembers.role,
      name: users.name,
      email: users.email,
    })
    .from(teamMembers)
    .innerJoin(users, eq(users.id, teamMembers.userId))
    .where(and(eq(teamMembers.teamId, access.team.id), eq(teamMembers.status, "active")));
  const rsvpRows = await db.select().from(rsvps).where(eq(rsvps.eventId, event.id));
  const attendanceRows = await db.select().from(attendance).where(eq(attendance.eventId, event.id));
  const guardians = await db
    .select()
    .from(playerGuardians)
    .where(eq(playerGuardians.teamId, access.team.id));
  const split = (await rsvpCounts(env, [event.id])).get(event.id);
  const linked = await linkedPlayerIds(env, access.team.id, access.user.id);
  const mySelf = rsvpRows.find((row) => row.respondentKey === selfRespondentKey(access.user.id));
  const playerLabelMap = playerLabels(roster);
  const playerRsvps = roster.map((player) => {
    const rsvp = rsvpRows.find((row) => row.respondentKey === playerRespondentKey(player.id));
    const mark = attendanceRows.find((row) => row.playerId === player.id);
    return {
      playerId: player.id,
      playerName: player.name,
      playerLabel: playerLabelMap.get(player.id) ?? player.name,
      jerseyNumber: player.jerseyNumber,
      rsvp: rsvp
        ? { status: rsvp.status, note: rsvp.note, userId: rsvp.userId, updatedAt: rsvp.updatedAt }
        : null,
      attendance: mark?.status ?? null,
      canRsvp: linked.includes(player.id),
    };
  });
  const respondedPlayerIds = new Set(
    rsvpRows.filter((row) => row.playerId).map((row) => row.playerId),
  );
  const respondedUserIds = new Set(
    rsvpRows.filter((row) => row.respondentKey?.startsWith("user:")).map((row) => row.userId),
  );
  const unansweredPlayers = roster
    .filter((player) => !respondedPlayerIds.has(player.id))
    .map((player) => ({ id: player.id, name: player.name, label: playerLabelMap.get(player.id) ?? player.name }));
  const unansweredMembers = members
    .filter((member) => !respondedUserIds.has(member.userId))
    .map((member) => ({ userId: member.userId, name: member.name, role: member.role }));
  const notices = await db
    .select()
    .from(rsvpReminders)
    .where(
      and(
        eq(rsvpReminders.eventId, event.id),
        eq(rsvpReminders.recipientUserId, access.user.id),
        eq(rsvpReminders.status, "open"),
      ),
    );

  const targets = computeReminderTargets({
    selfUserId: access.user.id,
    roster,
    members: members.map((member) => ({ userId: member.userId, email: member.email })),
    rsvpRows,
    guardians,
  });
  const sessionPast = hasStarted(event.startsAt);
  const cancelled = event.status === "cancelled";
  const lastSentAt = await latestReminderAt(env, event.id);
  const reminderInfo = {
    reachableCount: targets.reachableCount,
    channels: targets.channels,
    canRemind: !cancelled && !sessionPast && targets.reachableCount > 0,
    reason: cancelled
      ? "cancelled"
      : sessionPast
        ? "past"
        : targets.reachableCount === 0
          ? "none"
          : null,
    lastSentAt,
  };

  return {
    event: serializeEvent(event, access.team.sport, split, roster.length),
    canManage: access.membership.role === "owner" || access.membership.role === "coach",
    myRsvp: mySelf ? { status: mySelf.status, note: mySelf.note } : null,
    reminderInfo,
    linkedPlayerIds: linked,
    players: playerRsvps,
    members: members.map((member) => {
      const rsvp = rsvpRows.find((row) => row.respondentKey === selfRespondentKey(member.userId));
      return {
        userId: member.userId,
        name: member.name,
        role: member.role,
        rsvp: rsvp ? { status: rsvp.status, note: rsvp.note } : null,
      };
    }),
    unanswered: {
      players: unansweredPlayers,
      members: unansweredMembers,
    },
    notices: notices.map((row) => ({ id: row.id, message: row.message, dueAt: row.dueAt })),
    guardians: guardians.map((row) => ({ playerId: row.playerId, userId: row.userId })),
  };
}

eventRoutes.get("/:teamId/events/:eventId", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  const detail = await eventDetail(c.env, access, c.req.param("eventId"));
  if (!detail) {
    return c.json({ error: "Event not found." }, 404);
  }
  return c.json(detail);
});

eventRoutes.patch("/:teamId/events/:eventId", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can edit events." }, 403);
  }
  const existing = await loadEvent(c.env, access.team.id, c.req.param("eventId"));
  if (!existing) {
    return c.json({ error: "Event not found." }, 404);
  }
  if (existing.status === "cancelled") {
    return c.json({ error: "Cancelled events cannot be edited." }, 409);
  }
  const body = await readJson(c.req.raw);
  const type = body.type == null ? existing.type : body.type;
  const title = body.title == null ? existing.title : requiredString(body.title, 80);
  const startsAt = body.startsAt == null ? existing.startsAt : parseIso(body.startsAt);
  const endsAt = body.endsAt == null ? existing.endsAt : parseIso(body.endsAt);
  const location = body.location === undefined ? existing.location : optionalString(body.location, 120);
  const notes = body.notes === undefined ? existing.notes : optionalString(body.notes, 500);
  const scope = body.scope === "series" ? "series" : "occurrence";
  if (typeof type !== "string" || !isEventType(type) || !title || !startsAt || !endsAt) {
    return c.json({ error: "Enter a type, title, start, and end for the event." }, 400);
  }
  if (Date.parse(endsAt) <= Date.parse(startsAt)) {
    return c.json({ error: "The end time must be after the start time." }, 400);
  }
  const db = drizzle(c.env.DB);
  const timestamp = nowIso();
  if (scope === "series" && existing.seriesId) {
    const future = await db
      .select()
      .from(events)
      .where(and(eq(events.teamId, access.team.id), eq(events.seriesId, existing.seriesId)));
    for (const row of future) {
      if (row.status === "cancelled") continue;
      if (String(row.startsAt) < String(existing.startsAt)) continue;
      await db
        .update(events)
        .set({
          type,
          title,
          location,
          notes,
          updatedAt: timestamp,
        })
        .where(and(eq(events.id, row.id), eq(events.teamId, access.team.id)));
    }
    await db
      .update(eventSeries)
      .set({ type, title, location, notes, updatedAt: timestamp })
      .where(and(eq(eventSeries.id, existing.seriesId), eq(eventSeries.teamId, access.team.id)));
  } else {
    await db
      .update(events)
      .set({
        type,
        title,
        startsAt,
        endsAt,
        location,
        notes,
        updatedAt: timestamp,
      })
      .where(and(eq(events.id, existing.id), eq(events.teamId, access.team.id)));
  }
  const detail = await eventDetail(c.env, access, existing.id);
  return c.json(detail);
});

eventRoutes.post("/:teamId/events/:eventId/cancel", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can cancel events." }, 403);
  }
  const existing = await loadEvent(c.env, access.team.id, c.req.param("eventId"));
  if (!existing) {
    return c.json({ error: "Event not found." }, 404);
  }
  const db = drizzle(c.env.DB);
  await db
    .update(events)
    .set({ status: "cancelled", updatedAt: nowIso() })
    .where(and(eq(events.id, existing.id), eq(events.teamId, access.team.id)));
  await notifyTeam(c.env, {
    teamId: access.team.id,
    kind: "event_cancelled",
    title: `${existing.title ?? "An event"} was cancelled`,
    body: `${existing.title ?? "An event"} on ${access.team.name} was cancelled.`,
    href: `/teams/${access.team.id}/schedule/${existing.id}`,
    exceptUserId: access.user.id,
  });
  const detail = await eventDetail(c.env, access, existing.id);
  return c.json(detail);
});

async function upsertRsvp(
  env: Env,
  input: {
    teamId: string;
    eventId: string;
    userId: string;
    playerId: string | null;
    respondentKey: string;
    status: string;
    note: string | null;
  },
) {
  const db = drizzle(env.DB);
  const existing = await db
    .select()
    .from(rsvps)
    .where(and(eq(rsvps.eventId, input.eventId), eq(rsvps.respondentKey, input.respondentKey)))
    .get();
  const timestamp = nowIso();
  if (existing) {
    await db
      .update(rsvps)
      .set({
        userId: input.userId,
        playerId: input.playerId,
        status: input.status,
        // Set the note to exactly what was sent so a coach or family can also
        // clear it. The client always sends the note currently shown for this
        // respondent, so a status-only change does not wipe an existing note.
        note: input.note,
        updatedAt: timestamp,
      })
      .where(and(eq(rsvps.id, existing.id), eq(rsvps.teamId, input.teamId)));
    return { ...existing, ...input, updatedAt: timestamp };
  }
  const row = {
    id: newId(),
    teamId: input.teamId,
    eventId: input.eventId,
    userId: input.userId,
    playerId: input.playerId,
    respondentKey: input.respondentKey,
    status: input.status,
    note: input.note,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  await db.insert(rsvps).values(row);
  return row;
}

eventRoutes.put("/:teamId/events/:eventId/rsvp", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  const event = await loadEvent(c.env, access.team.id, c.req.param("eventId"));
  if (!event) {
    return c.json({ error: "Event not found." }, 404);
  }
  if (event.status === "cancelled") {
    return c.json({ error: "This event was cancelled." }, 409);
  }
  const body = await readJson(c.req.raw);
  const status = typeof body.status === "string" ? body.status : "";
  if (!isRsvpStatus(status)) {
    return c.json({ error: "Choose Yes, No, or Maybe." }, 400);
  }
  const note = optionalString(body.note, 240);
  const playerId = optionalString(body.playerId, 80);
  if (playerId) {
    const db = drizzle(c.env.DB);
    const player = await db
      .select()
      .from(players)
      .where(and(eq(players.id, playerId), eq(players.teamId, access.team.id)))
      .get();
    if (!player) {
      return c.json({ error: "That player is not on this roster." }, 404);
    }
    const allowed = await userCanRsvpForPlayer(c.env, access.team.id, access.user.id, playerId);
    const coach = membershipCanManage(access.membership);
    if (!allowed && !coach) {
      return c.json({ error: "You can only RSVP for yourself or a linked player." }, 403);
    }
    await upsertRsvp(c.env, {
      teamId: access.team.id,
      eventId: event.id,
      userId: access.user.id,
      playerId,
      respondentKey: playerRespondentKey(playerId),
      status,
      note,
    });
  } else {
    await upsertRsvp(c.env, {
      teamId: access.team.id,
      eventId: event.id,
      userId: access.user.id,
      playerId: null,
      respondentKey: selfRespondentKey(access.user.id),
      status,
      note,
    });
  }
  const db = drizzle(c.env.DB);
  await db
    .update(rsvpReminders)
    .set({ status: "dismissed", updatedAt: nowIso() })
    .where(
      and(
        eq(rsvpReminders.eventId, event.id),
        eq(rsvpReminders.recipientUserId, access.user.id),
        eq(rsvpReminders.status, "open"),
      ),
    );
  await incrementTeamMetric(c.env, access.team.id, "rsvps_submitted");
  const detail = await eventDetail(c.env, access, event.id);
  return c.json(detail);
});

eventRoutes.post("/:teamId/events/:eventId/reminders", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can send RSVP reminders." }, 403);
  }
  const event = await loadEvent(c.env, access.team.id, c.req.param("eventId"));
  if (!event) {
    return c.json({ error: "Event not found." }, 404);
  }
  if (event.status === "cancelled") {
    return c.json({ error: "This event was cancelled." }, 409);
  }
  if (hasStarted(event.startsAt)) {
    return c.json(
      { error: "This session has already started, so an RSVP reminder would not help." },
      409,
    );
  }
  const db = drizzle(c.env.DB);
  const roster = await db.select().from(players).where(eq(players.teamId, access.team.id));
  const members = await db
    .select({
      userId: teamMembers.userId,
      name: users.name,
      email: users.email,
    })
    .from(teamMembers)
    .innerJoin(users, eq(users.id, teamMembers.userId))
    .where(and(eq(teamMembers.teamId, access.team.id), eq(teamMembers.status, "active")));
  const rsvpRows = await db.select().from(rsvps).where(eq(rsvps.eventId, event.id));
  const guardians = await db
    .select()
    .from(playerGuardians)
    .where(eq(playerGuardians.teamId, access.team.id));

  const targets = computeReminderTargets({
    selfUserId: access.user.id,
    roster,
    members: members.map((member) => ({ userId: member.userId, email: member.email })),
    rsvpRows,
    guardians,
  });

  // Nobody reachable still owes an RSVP: say so rather than sending an empty
  // reminder. The button is also disabled in this state in the UI.
  if (targets.reachableCount === 0) {
    const detail = await eventDetail(c.env, access, event.id);
    return c.json({
      ...detail,
      reminder: {
        stored: 0,
        emailed: 0,
        skipped: false,
        reachableCount: 0,
        channels: [],
        fallback: false,
        message:
          "Nobody still needs a reminder. Everyone with an account has responded, and any unlinked players have no email on file.",
      },
    });
  }

  // Prevent duplicate sends from a repeated click: if a batch for this event
  // went out in the last minute, ignore the click instead of sending again.
  const lastSentAt = await latestReminderAt(c.env, event.id);
  if (lastSentAt && Date.now() - Date.parse(lastSentAt) < 60_000) {
    const detail = await eventDetail(c.env, access, event.id);
    return c.json({
      ...detail,
      reminder: {
        stored: 0,
        emailed: 0,
        skipped: true,
        reachableCount: targets.reachableCount,
        channels: targets.channels,
        fallback: false,
        message: "Reminders were just sent a moment ago, so this click was ignored to avoid duplicates.",
      },
    });
  }

  const timestamp = nowIso();
  const message = `Please RSVP for ${event.title ?? "the upcoming event"} on ${access.team.name}.`;
  let emailed = 0;
  let stored = 0;
  for (const target of targets.rosterEmails) {
    const player = roster.find((row) => row.id === target.playerId);
    const emailSent = await sendEmail(c.env, {
      to: target.email,
      subject: `RSVP reminder: ${event.title ?? access.team.name}`,
      text: `${message}\n\nThis reminder is for ${player?.name ?? "a player"}.`,
    });
    if (emailSent) emailed += 1;
    await db.insert(rsvpReminders).values({
      id: newId(),
      teamId: access.team.id,
      eventId: event.id,
      createdBy: access.user.id,
      recipientUserId: null,
      recipientPlayerId: target.playerId,
      channel: emailSent ? "email" : "roster_email",
      emailAttempted: 1,
      emailSent: emailSent ? 1 : 0,
      status: "open",
      message,
      dueAt: timestamp,
      createdAt: timestamp,
      updatedAt: timestamp,
    });
    stored += 1;
  }
  for (const recipient of targets.userRecipients) {
    let emailSent = false;
    const attempted = Boolean(recipient.email);
    if (recipient.email) {
      emailSent = await sendEmail(c.env, {
        to: recipient.email,
        subject: `RSVP reminder: ${event.title ?? access.team.name}`,
        text: message,
      });
      if (emailSent) emailed += 1;
    }
    await db.insert(rsvpReminders).values({
      id: newId(),
      teamId: access.team.id,
      eventId: event.id,
      createdBy: access.user.id,
      recipientUserId: recipient.userId,
      recipientPlayerId: recipient.playerId,
      channel: emailSent ? "email" : "in_app",
      emailAttempted: attempted ? 1 : 0,
      emailSent: emailSent ? 1 : 0,
      status: "open",
      message,
      dueAt: timestamp,
      createdAt: timestamp,
      updatedAt: timestamp,
    });
    await notifyUser(c.env, {
      teamId: access.team.id,
      userId: recipient.userId,
      email: recipient.email,
      kind: "rsvp_reminder",
      title: `RSVP reminder: ${event.title ?? access.team.name}`,
      body: message,
      href: `/teams/${access.team.id}/schedule/${event.id}`,
      timestamp,
      skipEmail: true,
      emailSent,
    });
    stored += 1;
  }

  const detail = await eventDetail(c.env, access, event.id);
  return c.json({
    ...detail,
    reminder: {
      stored,
      emailed,
      skipped: false,
      reachableCount: targets.reachableCount,
      channels: targets.channels,
      fallback: emailed === 0,
      message:
        emailed > 0
          ? `Reminders sent by email to ${emailed} ${emailed === 1 ? "person" : "people"}. In-app notices were stored as well.`
          : "Reminders stored as in-app notices. Email was not sent, so they show on the team and event pages.",
    },
  });
});

eventRoutes.put("/:teamId/events/:eventId/attendance", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can mark attendance." }, 403);
  }
  const event = await loadEvent(c.env, access.team.id, c.req.param("eventId"));
  if (!event) {
    return c.json({ error: "Event not found." }, 404);
  }
  const body = await readJson(c.req.raw);
  const marks = Array.isArray(body.marks) ? body.marks : [];
  const db = drizzle(c.env.DB);
  const timestamp = nowIso();
  for (const raw of marks) {
    if (!raw || typeof raw !== "object") continue;
    const mark = raw as Record<string, unknown>;
    const playerId = optionalString(mark.playerId, 80);
    if (!playerId) continue;
    const player = await db
      .select()
      .from(players)
      .where(and(eq(players.id, playerId), eq(players.teamId, access.team.id)))
      .get();
    if (!player) {
      return c.json({ error: "That player is not on this roster." }, 404);
    }
    const existing = await db
      .select()
      .from(attendance)
      .where(and(eq(attendance.eventId, event.id), eq(attendance.playerId, playerId)))
      .get();
    if (mark.status == null || mark.status === "") {
      if (existing) {
        await db
          .delete(attendance)
          .where(and(eq(attendance.id, existing.id), eq(attendance.teamId, access.team.id)));
      }
      continue;
    }
    if (typeof mark.status !== "string" || !isAttendanceStatus(mark.status)) {
      return c.json({ error: "Attendance must be Present, Absent, Late, or Excused." }, 400);
    }
    if (existing) {
      await db
        .update(attendance)
        .set({ status: mark.status, markedBy: access.user.id, updatedAt: timestamp })
        .where(and(eq(attendance.id, existing.id), eq(attendance.teamId, access.team.id)));
    } else {
      await db.insert(attendance).values({
        id: newId(),
        teamId: access.team.id,
        eventId: event.id,
        playerId,
        status: mark.status,
        markedBy: access.user.id,
        createdAt: timestamp,
        updatedAt: timestamp,
      });
    }
  }
  const detail = await eventDetail(c.env, access, event.id);
  return c.json(detail);
});

eventRoutes.post("/:teamId/events/:eventId/attendance/copy-rsvp", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can mark attendance." }, 403);
  }
  const event = await loadEvent(c.env, access.team.id, c.req.param("eventId"));
  if (!event) {
    return c.json({ error: "Event not found." }, 404);
  }
  const body = await readJson(c.req.raw).catch(() => ({}) as Record<string, unknown>);
  const mode = body.mode === "overwrite" ? "overwrite" : "fill";
  const preview = body.preview === true;
  const db = drizzle(c.env.DB);
  const roster = await db.select().from(players).where(eq(players.teamId, access.team.id));
  const rsvpRows = await db.select().from(rsvps).where(eq(rsvps.eventId, event.id));
  const attendanceRows = await db.select().from(attendance).where(eq(attendance.eventId, event.id));
  const existingByPlayer = new Map(attendanceRows.map((row) => [row.playerId, row]));

  // Build a plan. "fill" only sets players who have no mark yet, so manual
  // corrections are never silently overwritten. "overwrite" also replaces
  // existing marks that differ, and keeps an undo snapshot.
  const plan: { playerId: string; status: string; previousStatus: string | null }[] = [];
  let willAdd = 0;
  let willChange = 0;
  let willKeepManual = 0;
  for (const player of roster) {
    const rsvp = rsvpRows.find((row) => row.respondentKey === playerRespondentKey(player.id));
    if (!rsvp || (rsvp.status !== "yes" && rsvp.status !== "no")) {
      continue;
    }
    const status = rsvp.status === "yes" ? "present" : "absent";
    const existing = existingByPlayer.get(player.id);
    if (!existing || !existing.status) {
      willAdd += 1;
      plan.push({ playerId: player.id, status, previousStatus: null });
    } else if (existing.status === status) {
      // Already matches the RSVP; nothing to do.
      continue;
    } else if (mode === "overwrite") {
      willChange += 1;
      plan.push({ playerId: player.id, status, previousStatus: existing.status });
    } else {
      willKeepManual += 1;
    }
  }

  if (preview) {
    return c.json({ preview: { mode, willAdd, willChange, willKeepManual } });
  }

  const timestamp = nowIso();
  const undo: { playerId: string; status: string | null }[] = [];
  for (const item of plan) {
    undo.push({ playerId: item.playerId, status: item.previousStatus });
    const existing = existingByPlayer.get(item.playerId);
    if (existing) {
      await db
        .update(attendance)
        .set({ status: item.status, markedBy: access.user.id, updatedAt: timestamp })
        .where(and(eq(attendance.id, existing.id), eq(attendance.teamId, access.team.id)));
    } else {
      await db.insert(attendance).values({
        id: newId(),
        teamId: access.team.id,
        eventId: event.id,
        playerId: item.playerId,
        status: item.status,
        markedBy: access.user.id,
        createdAt: timestamp,
        updatedAt: timestamp,
      });
    }
  }
  const detail = await eventDetail(c.env, access, event.id);
  return c.json({ ...detail, copy: { mode, added: willAdd, changed: willChange, keptManual: willKeepManual, undo } });
});

eventRoutes.get("/:teamId/players/:playerId/attendance", async (c) => {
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
  if (!player) {
    return c.json({ error: "Player not found." }, 404);
  }
  const rows = await db
    .select({
      attendance,
      event: events,
    })
    .from(attendance)
    .innerJoin(events, eq(events.id, attendance.eventId))
    .where(and(eq(attendance.teamId, access.team.id), eq(attendance.playerId, player.id)));
  rows.sort((a, b) => String(b.event.startsAt).localeCompare(String(a.event.startsAt)));
  return c.json({
    player: { id: player.id, name: player.name, jerseyNumber: player.jerseyNumber },
    history: rows.map((row) => ({
      id: row.attendance.id,
      status: row.attendance.status,
      eventId: row.event.id,
      title: row.event.title,
      type: row.event.type,
      typeLabel: eventTypeLabel(row.event.type ?? "", access.team.sport),
      startsAt: row.event.startsAt,
      eventStatus: row.event.status,
    })),
  });
});

eventRoutes.post("/:teamId/players/:playerId/guardians", async (c) => {
  const access = await requireMember(c, c.req.param("teamId"));
  if ("error" in access) {
    return c.json({ error: access.error }, access.status);
  }
  if (!membershipCanManage(access.membership)) {
    return c.json({ error: "Only coaches and owners can link parents to players." }, 403);
  }
  const db = drizzle(c.env.DB);
  const player = await db
    .select()
    .from(players)
    .where(and(eq(players.id, c.req.param("playerId")), eq(players.teamId, access.team.id)))
    .get();
  if (!player) {
    return c.json({ error: "Player not found." }, 404);
  }
  const body = await readJson(c.req.raw);
  const userId = requiredString(body.userId, 80);
  if (!userId) {
    return c.json({ error: "Choose a parent on this team." }, 400);
  }
  const member = await getMembership(c.env, access.team.id, userId);
  if (!member || member.role !== "parent") {
    return c.json({ error: "Link a parent who has already joined this team." }, 400);
  }
  const existing = await db
    .select()
    .from(playerGuardians)
    .where(and(eq(playerGuardians.playerId, player.id), eq(playerGuardians.userId, userId)))
    .get();
  if (!existing) {
    const timestamp = nowIso();
    await db.insert(playerGuardians).values({
      id: newId(),
      teamId: access.team.id,
      playerId: player.id,
      userId,
      createdAt: timestamp,
      updatedAt: timestamp,
    });
  }
  return c.json({ ok: true });
});
