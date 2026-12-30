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

async function addParent(ownerCookie: string, teamId: string) {
  const parent = await signUp(`parent-${crypto.randomUUID()}@example.com`, "Parent");
  const inviteResponse = await api(`/api/teams/${teamId}/invites`, {
    method: "POST",
    cookie: ownerCookie,
    body: JSON.stringify({ role: "parent" }),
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

describe("notifications, export, and usage", () => {
  it("notifies other members, keeps notices private, and exports scoped CSV", async () => {
    const owner = await signUp(`m4-coach-${crypto.randomUUID()}@example.com`, "Coach");
    const team = await createTeam(owner.cookie, "Notice FC");
    const other = await createTeam(owner.cookie, "Other Notice FC");
    await addPlayer(owner.cookie, team.id, "Maya Chen");
    const parent = await addParent(owner.cookie, team.id);
    const stranger = await signUp(`m4-stranger-${crypto.randomUUID()}@example.com`, "Stranger");

    const posted = await api(`/api/teams/${team.id}/announcements`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ title: "Kit reminder", body: "Bring both kits on Saturday." }),
    });
    expect(posted.status).toBe(201);

    const parentNotices = await api("/api/notifications", { cookie: parent.cookie });
    expect(parentNotices.status).toBe(200);
    const parentBody = await parentNotices.json();
    expect(parentBody.unread).toBeGreaterThan(0);
    expect(parentBody.notifications.some((row: { title: string }) => row.title === "Kit reminder")).toBe(
      true,
    );

    const ownerNotices = await api("/api/notifications", { cookie: owner.cookie });
    const ownerBody = await ownerNotices.json();
    expect(ownerBody.notifications.some((row: { title: string }) => row.title === "Kit reminder")).toBe(
      false,
    );

    const strangerNotices = await api("/api/notifications", { cookie: stranger.cookie });
    const strangerBody = await strangerNotices.json();
    expect(strangerBody.notifications).toEqual([]);

    const created = await api(`/api/teams/${team.id}/events`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ type: "practice", title: "Tuesday training", ...futureWindow(3) }),
    });
    expect(created.status).toBe(201);
    const eventId = (await created.json()).event.id as string;

    const afterEvent = await api("/api/notifications", { cookie: parent.cookie });
    const afterEventBody = await afterEvent.json();
    expect(
      afterEventBody.notifications.some((row: { title: string }) => row.title.includes("Tuesday training")),
    ).toBe(true);

    const cancelled = await api(`/api/teams/${team.id}/events/${eventId}/cancel`, {
      method: "POST",
      cookie: owner.cookie,
    });
    expect(cancelled.status).toBe(200);

    const rosterCsv = await api(`/api/teams/${team.id}/export/roster.csv`, { cookie: parent.cookie });
    expect(rosterCsv.status).toBe(200);
    expect(rosterCsv.headers.get("Content-Type")).toContain("text/csv");
    const rosterText = await rosterCsv.text();
    expect(rosterText).toContain("Maya Chen");

    const blocked = await api(`/api/teams/${team.id}/export/roster.csv`, { cookie: stranger.cookie });
    expect(blocked.status).toBe(404);

    const attendanceDenied = await api(`/api/teams/${team.id}/export/attendance.csv`, {
      cookie: parent.cookie,
    });
    expect(attendanceDenied.status).toBe(403);

    const attendanceCsv = await api(`/api/teams/${team.id}/export/attendance.csv`, {
      cookie: owner.cookie,
    });
    expect(attendanceCsv.status).toBe(200);

    const otherRoster = await api(`/api/teams/${other.id}/export/roster.csv`, { cookie: parent.cookie });
    expect(otherRoster.status).toBe(404);

    const usage = await api("/api/usage", { cookie: owner.cookie });
    expect(usage.status).toBe(200);
    const usageBody = await usage.json();
    expect(usageBody.ownedTeams).toBe(2);
    expect(usageBody.freeTeamLimit).toBe(3);

    const teamUsage = await api(`/api/usage/teams/${team.id}`, { cookie: owner.cookie });
    expect(teamUsage.status).toBe(200);
    const teamUsageBody = await teamUsage.json();
    expect(teamUsageBody.eventsCreated).toBeGreaterThan(0);
    expect(teamUsageBody.softLimitReached).toBe(false);

    const hiddenUsage = await api(`/api/usage/teams/${team.id}`, { cookie: stranger.cookie });
    expect(hiddenUsage.status).toBe(404);
  });
});
