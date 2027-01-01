import { describe, expect, it } from "vitest";
import { api, signUp } from "./helpers";

async function createTeam(cookie: string, name: string) {
  const created = await api("/api/teams", {
    method: "POST",
    cookie,
    body: JSON.stringify({ name, sport: "soccer", ageGroup: "U12", season: "2026" }),
  });
  expect(created.status).toBe(201);
  return (await created.json()).team as { id: string };
}

async function addPlayer(cookie: string, teamId: string, name: string) {
  const created = await api(`/api/teams/${teamId}/players`, {
    method: "POST",
    cookie,
    body: JSON.stringify({ name }),
  });
  expect(created.status).toBe(201);
  return (await created.json()).player as { id: string };
}

async function createEvent(cookie: string, teamId: string, body: Record<string, unknown>) {
  const created = await api(`/api/teams/${teamId}/events`, {
    method: "POST",
    cookie,
    body: JSON.stringify(body),
  });
  expect(created.status).toBe(201);
  return (await created.json()).event as { id: string };
}

function window(offsetDays: number) {
  const start = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  start.setUTCMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 90 * 60 * 1000);
  return { startsAt: start.toISOString(), endsAt: end.toISOString() };
}

async function setPlayerRsvp(cookie: string, teamId: string, eventId: string, playerId: string, status: string) {
  const res = await api(`/api/teams/${teamId}/events/${eventId}/rsvp`, {
    method: "PUT",
    cookie,
    body: JSON.stringify({ status, playerId }),
  });
  expect(res.status).toBe(200);
}

async function mark(cookie: string, teamId: string, eventId: string, playerId: string, status: string | null) {
  const res = await api(`/api/teams/${teamId}/events/${eventId}/attendance`, {
    method: "PUT",
    cookie,
    body: JSON.stringify({ marks: [{ playerId, status }] }),
  });
  expect(res.status).toBe(200);
  return (await res.json()) as { players: { playerId: string; attendance: string | null }[] };
}

function attendanceOf(detail: { players: { playerId: string; attendance: string | null }[] }, playerId: string) {
  return detail.players.find((row) => row.playerId === playerId)?.attendance ?? null;
}

describe("future attendance is a draft", () => {
  it("excludes marks on sessions that have not started from insights", async () => {
    const owner = await signUp(`fut-coach-${crypto.randomUUID()}@example.com`, "Coach");
    const team = await createTeam(owner.cookie, "Future FC");
    const alex = await addPlayer(owner.cookie, team.id, "Alex");

    const futureEvent = await createEvent(owner.cookie, team.id, {
      type: "practice",
      title: "Next week nets",
      ...window(6),
    });
    await mark(owner.cookie, team.id, futureEvent.id, alex.id, "present");

    const draftInsights = await api(`/api/teams/${team.id}/insights`, { cookie: owner.cookie });
    const draftPayload = await draftInsights.json();
    expect(draftPayload.insights.hasAttendance).toBe(false);
    const draftRow = draftPayload.insights.players.find((row: { playerId: string }) => row.playerId === alex.id);
    expect(draftRow.recorded).toBe(0);
    expect(draftRow.attendanceRate).toBe(null);

    // A completed session with the same mark does count.
    const pastEvent = await createEvent(owner.cookie, team.id, {
      type: "practice",
      title: "Last week nets",
      ...window(-6),
    });
    await mark(owner.cookie, team.id, pastEvent.id, alex.id, "present");
    const liveInsights = await api(`/api/teams/${team.id}/insights`, { cookie: owner.cookie });
    const livePayload = await liveInsights.json();
    expect(livePayload.insights.hasAttendance).toBe(true);
    const liveRow = livePayload.insights.players.find((row: { playerId: string }) => row.playerId === alex.id);
    expect(liveRow.recorded).toBe(1);
    expect(liveRow.attendanceRate).toBe(100);
  });
});

describe("safe copy from RSVP", () => {
  it("fills unmarked only, previews changes, and keeps manual marks", async () => {
    const owner = await signUp(`copy-coach-${crypto.randomUUID()}@example.com`, "Coach");
    const team = await createTeam(owner.cookie, "Copy United");
    const alex = await addPlayer(owner.cookie, team.id, "Alex");
    const sam = await addPlayer(owner.cookie, team.id, "Sam");
    const max = await addPlayer(owner.cookie, team.id, "Max");

    const event = await createEvent(owner.cookie, team.id, { type: "match", title: "Saturday", ...window(-1) });
    await setPlayerRsvp(owner.cookie, team.id, event.id, alex.id, "yes");
    await setPlayerRsvp(owner.cookie, team.id, event.id, sam.id, "no");
    await setPlayerRsvp(owner.cookie, team.id, event.id, max.id, "maybe");
    // Alex gets a manual correction that differs from the RSVP.
    await mark(owner.cookie, team.id, event.id, alex.id, "late");

    const previewRes = await api(`/api/teams/${team.id}/events/${event.id}/attendance/copy-rsvp`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ mode: "fill", preview: true }),
    });
    const preview = (await previewRes.json()).preview;
    expect(preview).toEqual({ mode: "fill", willAdd: 1, willChange: 0, willKeepManual: 1 });

    const fillRes = await api(`/api/teams/${team.id}/events/${event.id}/attendance/copy-rsvp`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ mode: "fill" }),
    });
    const fill = await fillRes.json();
    expect(attendanceOf(fill, alex.id)).toBe("late"); // manual mark preserved
    expect(attendanceOf(fill, sam.id)).toBe("absent"); // unmarked filled
    expect(attendanceOf(fill, max.id)).toBe(null); // maybe stays unmarked
    expect(fill.copy.added).toBe(1);
    expect(fill.copy.keptManual).toBe(1);
  });

  it("overwrites only on confirm and supports undo", async () => {
    const owner = await signUp(`ovr-coach-${crypto.randomUUID()}@example.com`, "Coach");
    const team = await createTeam(owner.cookie, "Overwrite Town");
    const alex = await addPlayer(owner.cookie, team.id, "Alex");

    const event = await createEvent(owner.cookie, team.id, { type: "match", title: "Sunday", ...window(-1) });
    await setPlayerRsvp(owner.cookie, team.id, event.id, alex.id, "yes");
    await mark(owner.cookie, team.id, event.id, alex.id, "late");

    const overwriteRes = await api(`/api/teams/${team.id}/events/${event.id}/attendance/copy-rsvp`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ mode: "overwrite" }),
    });
    const overwrite = await overwriteRes.json();
    expect(attendanceOf(overwrite, alex.id)).toBe("present");
    expect(overwrite.copy.changed).toBe(1);
    expect(overwrite.copy.undo).toEqual([{ playerId: alex.id, status: "late" }]);

    // Undo restores the earlier mark via the snapshot.
    const undoRes = await api(`/api/teams/${team.id}/events/${event.id}/attendance`, {
      method: "PUT",
      cookie: owner.cookie,
      body: JSON.stringify({ marks: overwrite.copy.undo }),
    });
    const undo = await undoRes.json();
    expect(attendanceOf(undo, alex.id)).toBe("late");
  });
});
