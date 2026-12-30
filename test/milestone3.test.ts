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

function pastWindow(daysAgo: number) {
  const start = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
  start.setUTCMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 90 * 60 * 1000);
  return { startsAt: start.toISOString(), endsAt: end.toISOString() };
}

function futureWindow(days: number) {
  const start = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  start.setUTCMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 90 * 60 * 1000);
  return { startsAt: start.toISOString(), endsAt: end.toISOString() };
}

describe("insights scoping", () => {
  it("computes attendance from this team only and hides other teams", async () => {
    const owner = await signUp(`insights-coach-${crypto.randomUUID()}@example.com`, "Coach");
    const team = await createTeam(owner.cookie, "Insights FC");
    const other = await createTeam(owner.cookie, "Other Insights FC");
    const maya = await addPlayer(owner.cookie, team.id, "Maya Chen");
    const jonah = await addPlayer(owner.cookie, team.id, "Jonah Patel");
    const sam = await addPlayer(owner.cookie, team.id, "Sam Okonkwo");
    const lucia = await addPlayer(owner.cookie, team.id, "Lucia Romero");
    const outsider = await addPlayer(owner.cookie, other.id, "Other Player");
    const stranger = await signUp(`insights-stranger-${crypto.randomUUID()}@example.com`, "Stranger");
    const parent = await addParent(owner.cookie, team.id, maya.id);

    const practiceOne = await api(`/api/teams/${team.id}/events`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ type: "practice", title: "Tuesday training", ...pastWindow(14) }),
    });
    const practiceTwo = await api(`/api/teams/${team.id}/events`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ type: "practice", title: "Thursday training", ...pastWindow(7) }),
    });
    const match = await api(`/api/teams/${team.id}/events`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ type: "match", title: "Friendly", ...pastWindow(5) }),
    });
    const otherEvent = await api(`/api/teams/${other.id}/events`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ type: "practice", title: "Other training", ...pastWindow(3) }),
    });
    const practiceOneId = (await practiceOne.json()).event.id as string;
    const practiceTwoId = (await practiceTwo.json()).event.id as string;
    const matchId = (await match.json()).event.id as string;
    const otherEventId = (await otherEvent.json()).event.id as string;

    for (const eventId of [practiceOneId, practiceTwoId]) {
      const marked = await api(`/api/teams/${team.id}/events/${eventId}/attendance`, {
        method: "PUT",
        cookie: owner.cookie,
        body: JSON.stringify({
          marks: [
            { playerId: maya.id, status: "absent" },
            { playerId: jonah.id, status: "absent" },
            { playerId: sam.id, status: "absent" },
            { playerId: lucia.id, status: "present" },
          ],
        }),
      });
      expect(marked.status).toBe(200);
    }

    const matchMarks = await api(`/api/teams/${team.id}/events/${matchId}/attendance`, {
      method: "PUT",
      cookie: owner.cookie,
      body: JSON.stringify({
        marks: [
          { playerId: maya.id, status: "present" },
          { playerId: jonah.id, status: "late" },
          { playerId: sam.id, status: "absent" },
          { playerId: lucia.id, status: "present" },
        ],
      }),
    });
    expect(matchMarks.status).toBe(200);

    const otherMarks = await api(`/api/teams/${other.id}/events/${otherEventId}/attendance`, {
      method: "PUT",
      cookie: owner.cookie,
      body: JSON.stringify({ marks: [{ playerId: outsider.id, status: "present" }] }),
    });
    expect(otherMarks.status).toBe(200);

    const insights = await api(`/api/teams/${team.id}/insights`, { cookie: owner.cookie });
    expect(insights.status).toBe(200);
    const payload = await insights.json();
    expect(payload.insights.weeklySummary).toBe("3 players missed the last 2 training sessions.");
    const luciaRow = payload.insights.players.find((row: { playerId: string }) => row.playerId === lucia.id);
    const samRow = payload.insights.players.find((row: { playerId: string }) => row.playerId === sam.id);
    expect(luciaRow.attendanceRate).toBe(100);
    expect(samRow.attendanceRate).toBe(0);
    expect(payload.insights.mostPlayed.map((row: { name: string }) => row.name)).toEqual(
      expect.arrayContaining(["Lucia Romero", "Maya Chen", "Jonah Patel"]),
    );
    expect(payload.insights.leastPlayed.map((row: { name: string }) => row.name)).toEqual(["Sam Okonkwo"]);
    expect(payload.insights.players.some((row: { playerId: string }) => row.playerId === outsider.id)).toBe(
      false,
    );

    const parentView = await api(`/api/teams/${team.id}/insights`, { cookie: parent.cookie });
    expect(parentView.status).toBe(200);

    const hidden = await api(`/api/teams/${team.id}/insights`, { cookie: stranger.cookie });
    expect(hidden.status).toBe(404);
  });
});

describe("announcement authorization", () => {
  it("lets coaches post, members read, and blocks parents and other teams", async () => {
    const owner = await signUp(`msg-coach-${crypto.randomUUID()}@example.com`, "Coach");
    const team = await createTeam(owner.cookie, "Messages FC");
    const player = await addPlayer(owner.cookie, team.id, "Maya Chen");
    const parent = await addParent(owner.cookie, team.id, player.id);
    const stranger = await signUp(`msg-stranger-${crypto.randomUUID()}@example.com`, "Stranger");

    const posted = await api(`/api/teams/${team.id}/announcements`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ title: "Kit reminder", body: "Bring both kits." }),
    });
    expect(posted.status).toBe(201);

    const parentRead = await api(`/api/teams/${team.id}/announcements`, { cookie: parent.cookie });
    expect(parentRead.status).toBe(200);
    expect((await parentRead.json()).announcements).toHaveLength(1);

    const parentPost = await api(`/api/teams/${team.id}/announcements`, {
      method: "POST",
      cookie: parent.cookie,
      body: JSON.stringify({ body: "Should not post" }),
    });
    expect(parentPost.status).toBe(403);

    const hidden = await api(`/api/teams/${team.id}/announcements`, { cookie: stranger.cookie });
    expect(hidden.status).toBe(404);
    const hiddenPost = await api(`/api/teams/${team.id}/announcements`, {
      method: "POST",
      cookie: stranger.cookie,
      body: JSON.stringify({ body: "Nope" }),
    });
    expect(hiddenPost.status).toBe(404);

    const createdEvent = await api(`/api/teams/${team.id}/events`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ type: "match", title: "League match", ...futureWindow(4) }),
    });
    const event = (await createdEvent.json()).event as { id: string };
    const comment = await api(`/api/teams/${team.id}/events/${event.id}/comments`, {
      method: "POST",
      cookie: parent.cookie,
      body: JSON.stringify({ body: "We can bring oranges." }),
    });
    expect(comment.status).toBe(201);
    const strangerComment = await api(`/api/teams/${team.id}/events/${event.id}/comments`, {
      method: "POST",
      cookie: stranger.cookie,
      body: JSON.stringify({ body: "Should fail" }),
    });
    expect(strangerComment.status).toBe(404);
  });
});

describe("iCal output", () => {
  it("exports this team's schedule and keeps subscribe tokens team-scoped", async () => {
    const owner = await signUp(`cal-coach-${crypto.randomUUID()}@example.com`, "Coach");
    const team = await createTeam(owner.cookie, "Calendar FC");
    const other = await createTeam(owner.cookie, "Other Calendar FC");
    const parent = await addParent(owner.cookie, team.id);
    const stranger = await signUp(`cal-stranger-${crypto.randomUUID()}@example.com`, "Stranger");

    const created = await api(`/api/teams/${team.id}/events`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({
        type: "practice",
        title: "Tuesday training",
        location: "Riverside Park",
        ...futureWindow(2),
      }),
    });
    expect(created.status).toBe(201);
    await api(`/api/teams/${other.id}/events`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({
        type: "match",
        title: "Secret other match",
        ...futureWindow(3),
      }),
    });

    const download = await api(`/api/teams/${team.id}/calendar.ics`, { cookie: parent.cookie });
    expect(download.status).toBe(200);
    expect(download.headers.get("Content-Type")).toMatch(/text\/calendar/);
    const ics = await download.text();
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("SUMMARY:Tuesday training");
    expect(ics).toContain("LOCATION:Riverside Park");
    expect(ics).not.toContain("Secret other match");

    const hidden = await api(`/api/teams/${team.id}/calendar.ics`, { cookie: stranger.cookie });
    expect(hidden.status).toBe(404);

    const parentCreate = await api(`/api/teams/${team.id}/calendar/subscribe`, {
      method: "POST",
      cookie: parent.cookie,
    });
    expect(parentCreate.status).toBe(403);

    const createdFeed = await api(`/api/teams/${team.id}/calendar/subscribe`, {
      method: "POST",
      cookie: owner.cookie,
    });
    expect(createdFeed.status).toBe(201);
    const subscribeUrl = (await createdFeed.json()).subscribeUrl as string;
    const tokenPath = new URL(subscribeUrl).pathname;
    const feed = await api(tokenPath);
    expect(feed.status).toBe(200);
    const feedBody = await feed.text();
    expect(feedBody).toContain("SUMMARY:Tuesday training");
    expect(feedBody).not.toContain("Secret other match");

    const rotated = await api(`/api/teams/${team.id}/calendar/subscribe/rotate`, {
      method: "POST",
      cookie: owner.cookie,
    });
    expect(rotated.status).toBe(200);
    const oldFeed = await api(tokenPath);
    expect(oldFeed.status).toBe(404);
    const newPath = new URL((await rotated.json()).subscribeUrl as string).pathname;
    const newFeed = await api(newPath);
    expect(newFeed.status).toBe(200);

    const revoked = await api(`/api/teams/${team.id}/calendar/subscribe/revoke`, {
      method: "POST",
      cookie: owner.cookie,
    });
    expect(revoked.status).toBe(200);
    const afterRevoke = await api(newPath);
    expect(afterRevoke.status).toBe(404);
  });
});
