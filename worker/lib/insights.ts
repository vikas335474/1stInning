import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { sportLabels } from "../../shared/sports";
import { playerLabels } from "../../shared/players";
import { attendance, events, players } from "../db/schema";
import type { Env } from "../env";
import { isEligibleSession } from "./time";

export type PlayerInsight = {
  playerId: string;
  name: string;
  label: string;
  jerseyNumber: string | null;
  recorded: number;
  attended: number;
  missed: number;
  excused: number;
  attendanceRate: number | null;
  matchAppearances: number;
  matchRecorded: number;
};

export type InsightsPayload = {
  weeklySummary: string;
  practiceLabel: string;
  matchLabel: string;
  playingTimeNote: string;
  players: PlayerInsight[];
  mostPlayed: { playerId: string; name: string; label: string; matchAppearances: number }[];
  leastPlayed: { playerId: string; name: string; label: string; matchAppearances: number }[];
  hasAttendance: boolean;
  hasMatchAttendance: boolean;
};

function attendedStatus(status: string | null): boolean {
  return status === "present" || status === "late";
}

function countedStatus(status: string | null): boolean {
  return status === "present" || status === "late" || status === "absent";
}

function playerWord(count: number): string {
  return count === 1 ? "player" : "players";
}

export async function computeTeamInsights(env: Env, teamId: string, sport: string): Promise<InsightsPayload> {
  const db = drizzle(env.DB);
  const labels = sportLabels(sport);
  const roster = await db.select().from(players).where(eq(players.teamId, teamId));
  const playerLabelMap = playerLabels(roster);
  const eventRows = await db
    .select()
    .from(events)
    .where(and(eq(events.teamId, teamId), eq(events.status, "scheduled")));
  const marks = await db.select().from(attendance).where(eq(attendance.teamId, teamId));

  const now = Date.now();
  const pastEvents = eventRows
    .filter((event) => event.startsAt && Date.parse(event.startsAt) <= now)
    .sort((a, b) => String(b.startsAt).localeCompare(String(a.startsAt)));
  const eventById = new Map(eventRows.map((event) => [event.id, event]));
  const marksByPlayer = new Map<string, typeof marks>();
  for (const mark of marks) {
    if (!mark.playerId) continue;
    const list = marksByPlayer.get(mark.playerId) ?? [];
    list.push(mark);
    marksByPlayer.set(mark.playerId, list);
  }

  const playerInsights: PlayerInsight[] = roster.map((player) => {
    const playerMarks = marksByPlayer.get(player.id) ?? [];
    let recorded = 0;
    let attended = 0;
    let missed = 0;
    let excused = 0;
    let matchAppearances = 0;
    let matchRecorded = 0;
    for (const mark of playerMarks) {
      const event = mark.eventId ? eventById.get(mark.eventId) : undefined;
      // Only completed, eligible sessions count. Future or cancelled sessions
      // are drafts and never change a player's rate or ranking.
      if (!event || !isEligibleSession(event, now)) continue;
      if (mark.status === "excused") {
        excused += 1;
        continue;
      }
      if (!countedStatus(mark.status)) continue;
      recorded += 1;
      if (attendedStatus(mark.status)) attended += 1;
      if (mark.status === "absent") missed += 1;
      if (event.type === "match" || event.type === "tournament") {
        matchRecorded += 1;
        if (attendedStatus(mark.status)) matchAppearances += 1;
      }
    }
    return {
      playerId: player.id,
      name: player.name,
      label: playerLabelMap.get(player.id) ?? player.name,
      jerseyNumber: player.jerseyNumber,
      recorded,
      attended,
      missed,
      excused,
      attendanceRate: recorded === 0 ? null : Math.round((attended / recorded) * 100),
      matchAppearances,
      matchRecorded,
    };
  });

  playerInsights.sort((a, b) => a.name.localeCompare(b.name));

  const ranked = [...playerInsights].sort((a, b) => {
    if (b.matchAppearances !== a.matchAppearances) {
      return b.matchAppearances - a.matchAppearances;
    }
    return a.name.localeCompare(b.name);
  });
  const hasMatchAttendance = playerInsights.some((player) => player.matchRecorded > 0);
  const topCount = ranked[0]?.matchAppearances ?? 0;
  const bottomCount = ranked[ranked.length - 1]?.matchAppearances ?? 0;
  const mostPlayed = hasMatchAttendance
    ? ranked
        .filter((player) => player.matchAppearances === topCount)
        .map((player) => ({
          playerId: player.playerId,
          name: player.name,
          label: player.label,
          matchAppearances: player.matchAppearances,
        }))
    : [];
  const leastPlayed = hasMatchAttendance
    ? ranked
        .filter((player) => player.matchAppearances === bottomCount)
        .map((player) => ({
          playerId: player.playerId,
          name: player.name,
          label: player.label,
          matchAppearances: player.matchAppearances,
        }))
    : [];

  const practices = pastEvents.filter((event) => event.type === "practice");
  const practicesWithMarks = practices.filter((event) =>
    marks.some((mark) => mark.eventId === event.id && countedStatus(mark.status)),
  );
  const recentPractices = practicesWithMarks.slice(0, 2);
  let weeklySummary = `No recent ${labels.practice.toLowerCase()} attendance has been recorded yet.`;
  if (recentPractices.length === 1) {
    const event = recentPractices[0]!;
    const missed = roster.filter((player) => {
      const mark = marks.find((row) => row.eventId === event.id && row.playerId === player.id);
      return mark?.status === "absent";
    });
    if (missed.length > 0) {
      weeklySummary = `${missed.length} ${playerWord(missed.length)} missed the last ${labels.practice.toLowerCase()}.`;
    } else {
      weeklySummary = `Everyone with a mark attended the last ${labels.practice.toLowerCase()}.`;
    }
  } else if (recentPractices.length >= 2) {
    const [latest, previous] = recentPractices;
    const missedBoth = roster.filter((player) => {
      const latestMark = marks.find((row) => row.eventId === latest!.id && row.playerId === player.id);
      const previousMark = marks.find(
        (row) => row.eventId === previous!.id && row.playerId === player.id,
      );
      return latestMark?.status === "absent" && previousMark?.status === "absent";
    });
    if (missedBoth.length > 0) {
      weeklySummary = `${missedBoth.length} ${playerWord(missedBoth.length)} missed the last 2 ${labels.practicePlural.toLowerCase()}.`;
    } else {
      const missedLatest = roster.filter((player) => {
        const mark = marks.find((row) => row.eventId === latest!.id && row.playerId === player.id);
        return mark?.status === "absent";
      });
      if (missedLatest.length > 0) {
        weeklySummary = `${missedLatest.length} ${playerWord(missedLatest.length)} missed the last ${labels.practice.toLowerCase()}.`;
      } else {
        weeklySummary = `No player missed both of the last 2 ${labels.practicePlural.toLowerCase()}.`;
      }
    }
  }

  return {
    weeklySummary,
    practiceLabel: labels.practice,
    matchLabel: labels.match,
    playingTimeNote: `There is no minutes-played field yet, so ${labels.match.toLowerCase()} and tournament attendance is used as the playing-time stand-in.`,
    players: playerInsights,
    mostPlayed,
    leastPlayed,
    hasAttendance: playerInsights.some((player) => player.recorded > 0 || player.excused > 0),
    hasMatchAttendance,
  };
}
