import { describe, expect, it } from "vitest";
import { api, signUp } from "./helpers";

async function createTeam(cookie: string, name: string) {
  const created = await api("/api/teams", {
    method: "POST",
    cookie,
    body: JSON.stringify({
      name,
      sport: "soccer",
      ageGroup: "U12",
      season: "2026",
    }),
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

async function addParent(ownerCookie: string, teamId: string, playerId?: string) {
  const parent = await signUp(`parent-${crypto.randomUUID()}@example.com`, "Parent");
  const inviteResponse = await api(`/api/teams/${teamId}/invites`, {
    method: "POST",
    cookie: ownerCookie,
    body: JSON.stringify({ role: "parent", playerId }),
  });
  expect(inviteResponse.status).toBe(201);
  const invite = await inviteResponse.json();
  const token = invite.inviteUrl.split("/invite/")[1];
  const accepted = await api(`/api/invites/${token}/accept`, {
    method: "POST",
    cookie: parent.cookie,
  });
  expect(accepted.status).toBe(200);
  return parent;
}

function futureWindow(days: number) {
  const start = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  start.setUTCMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 90 * 60 * 1000);
  return { startsAt: start.toISOString(), endsAt: end.toISOString() };
}

describe("event authorization", () => {
  it("lets members view events and blocks parents from creating or cancelling them", async () => {
    const owner = await signUp(`coach-${crypto.randomUUID()}@example.com`, "Coach");
    const team = await createTeam(owner.cookie, "Northbridge United");
    const player = await addPlayer(owner.cookie, team.id, "Maya Chen");
    const parent = await addParent(owner.cookie, team.id, player.id);
    const stranger = await signUp(`stranger-${crypto.randomUUID()}@example.com`, "Stranger");
    const window = futureWindow(2);

    const created = await api(`/api/teams/${team.id}/events`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({
        type: "practice",
        title: "Tuesday training",
        ...window,
        location: "Riverside Park",
      }),
    });
    expect(created.status).toBe(201);
    const event = (await created.json()).event as { id: string };

    const parentList = await api(`/api/teams/${team.id}/events`, { cookie: parent.cookie });
    expect(parentList.status).toBe(200);
    expect((await parentList.json()).events).toHaveLength(1);

    const parentCreate = await api(`/api/teams/${team.id}/events`, {
      method: "POST",
      cookie: parent.cookie,
      body: JSON.stringify({
        type: "match",
        title: "Should fail",
        ...futureWindow(4),
      }),
    });
    expect(parentCreate.status).toBe(403);

    const parentCancel = await api(`/api/teams/${team.id}/events/${event.id}/cancel`, {
      method: "POST",
      cookie: parent.cookie,
    });
    expect(parentCancel.status).toBe(403);

    const parentAttendance = await api(`/api/teams/${team.id}/events/${event.id}/attendance`, {
      method: "PUT",
      cookie: parent.cookie,
      body: JSON.stringify({ marks: [{ playerId: player.id, status: "present" }] }),
    });
    expect(parentAttendance.status).toBe(403);

    const hidden = await api(`/api/teams/${team.id}/events`, { cookie: stranger.cookie });
    expect(hidden.status).toBe(404);
  });
});

describe("RSVP upsert", () => {
  it("stores one RSVP per user and updates it on a second submit", async () => {
    const owner = await signUp(`rsvp-coach-${crypto.randomUUID()}@example.com`, "Coach");
    const team = await createTeam(owner.cookie, "Lakeside FC");
    const window = futureWindow(3);
    const created = await api(`/api/teams/${team.id}/events`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({
        type: "match",
        title: "League match",
        ...window,
      }),
    });
    const event = (await created.json()).event as { id: string };

    const first = await api(`/api/teams/${team.id}/events/${event.id}/rsvp`, {
      method: "PUT",
      cookie: owner.cookie,
      body: JSON.stringify({ status: "yes", note: "On time" }),
    });
    expect(first.status).toBe(200);
    expect((await first.json()).myRsvp.status).toBe("yes");

    const second = await api(`/api/teams/${team.id}/events/${event.id}/rsvp`, {
      method: "PUT",
      cookie: owner.cookie,
      body: JSON.stringify({ status: "maybe", note: "Might be late" }),
    });
    expect(second.status).toBe(200);
    const detail = await second.json();
    expect(detail.myRsvp.status).toBe("maybe");
    expect(detail.myRsvp.note).toBe("Might be late");
    expect(detail.event.counts.yes).toBe(0);
    expect(detail.event.counts.maybe).toBe(1);
  });

  it("lets a linked parent RSVP for a player", async () => {
    const owner = await signUp(`link-coach-${crypto.randomUUID()}@example.com`, "Coach");
    const team = await createTeam(owner.cookie, "Harbor Town");
    const player = await addPlayer(owner.cookie, team.id, "Jonah Patel");
    const parent = await addParent(owner.cookie, team.id, player.id);
    const created = await api(`/api/teams/${team.id}/events`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({
        type: "practice",
        title: "Training",
        ...futureWindow(5),
      }),
    });
    const event = (await created.json()).event as { id: string };
    const rsvp = await api(`/api/teams/${team.id}/events/${event.id}/rsvp`, {
      method: "PUT",
      cookie: parent.cookie,
      body: JSON.stringify({ status: "no", playerId: player.id, note: "Family trip" }),
    });
    expect(rsvp.status).toBe(200);
    const detail = await rsvp.json();
    const row = detail.players.find((item: { playerId: string }) => item.playerId === player.id);
    expect(row.rsvp.status).toBe("no");
  });
});

describe("attendance copy from RSVP", () => {
  it("marks Yes as present and No as absent, and leaves Maybe and no-response unmarked", async () => {
    const owner = await signUp(`att-coach-${crypto.randomUUID()}@example.com`, "Coach");
    const team = await createTeam(owner.cookie, "Copy RSVP FC");
    const yesPlayer = await addPlayer(owner.cookie, team.id, "Yes Player");
    const noPlayer = await addPlayer(owner.cookie, team.id, "No Player");
    const maybePlayer = await addPlayer(owner.cookie, team.id, "Maybe Player");
    const silentPlayer = await addPlayer(owner.cookie, team.id, "Silent Player");
    const created = await api(`/api/teams/${team.id}/events`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({
        type: "practice",
        title: "Training",
        ...futureWindow(6),
      }),
    });
    const event = (await created.json()).event as { id: string };

    for (const [playerId, status] of [
      [yesPlayer.id, "yes"],
      [noPlayer.id, "no"],
      [maybePlayer.id, "maybe"],
    ] as const) {
      const rsvp = await api(`/api/teams/${team.id}/events/${event.id}/rsvp`, {
        method: "PUT",
        cookie: owner.cookie,
        body: JSON.stringify({ status, playerId }),
      });
      expect(rsvp.status).toBe(200);
    }

    const copied = await api(`/api/teams/${team.id}/events/${event.id}/attendance/copy-rsvp`, {
      method: "POST",
      cookie: owner.cookie,
    });
    expect(copied.status).toBe(200);
    const detail = await copied.json();
    const byId = Object.fromEntries(
      detail.players.map((player: { playerId: string; attendance: string | null }) => [
        player.playerId,
        player.attendance,
      ]),
    );
    expect(byId[yesPlayer.id]).toBe("present");
    expect(byId[noPlayer.id]).toBe("absent");
    expect(byId[maybePlayer.id]).toBeNull();
    expect(byId[silentPlayer.id]).toBeNull();
  });
});
