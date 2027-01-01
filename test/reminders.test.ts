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

async function addPlayer(cookie: string, teamId: string, body: Record<string, unknown>) {
  const created = await api(`/api/teams/${teamId}/players`, {
    method: "POST",
    cookie,
    body: JSON.stringify(body),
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

describe("smarter reminder controls", () => {
  it("reports a reachable count and channel, and dedupes repeated clicks", async () => {
    const owner = await signUp(`rem-${crypto.randomUUID()}@example.com`, "Coach");
    const team = await createTeam(owner.cookie, "Remind FC");
    await addPlayer(owner.cookie, team.id, { name: "Maya" });
    const event = await createEvent(owner.cookie, team.id, { type: "practice", title: "Nets", ...window(2) });

    let detail = await (await api(`/api/teams/${team.id}/events/${event.id}`, { cookie: owner.cookie })).json();
    // Owner is excluded as self; the player has no linked account and no email.
    expect(detail.reminderInfo.reachableCount).toBe(0);
    expect(detail.reminderInfo.canRemind).toBe(false);
    expect(detail.reminderInfo.reason).toBe("none");

    await addPlayer(owner.cookie, team.id, { name: "Sam", guardianEmail: "sam-parent@example.com" });
    detail = await (await api(`/api/teams/${team.id}/events/${event.id}`, { cookie: owner.cookie })).json();
    expect(detail.reminderInfo.reachableCount).toBe(1);
    expect(detail.reminderInfo.canRemind).toBe(true);
    expect(detail.reminderInfo.channels).toContain("email");

    const first = await (await api(`/api/teams/${team.id}/events/${event.id}/reminders`, {
      method: "POST",
      cookie: owner.cookie,
    })).json();
    expect(first.reminder.stored).toBe(1);
    expect(first.reminder.skipped).toBeFalsy();

    const second = await (await api(`/api/teams/${team.id}/events/${event.id}/reminders`, {
      method: "POST",
      cookie: owner.cookie,
    })).json();
    expect(second.reminder.skipped).toBe(true);
    expect(second.reminder.stored).toBe(0);
  });

  it("refuses a reminder once the session has started", async () => {
    const owner = await signUp(`rem2-${crypto.randomUUID()}@example.com`, "Coach");
    const team = await createTeam(owner.cookie, "Past FC");
    await addPlayer(owner.cookie, team.id, { name: "Sam", guardianEmail: "sam2@example.com" });
    const event = await createEvent(owner.cookie, team.id, { type: "match", title: "Done", ...window(-1) });
    const detail = await (await api(`/api/teams/${team.id}/events/${event.id}`, { cookie: owner.cookie })).json();
    expect(detail.reminderInfo.canRemind).toBe(false);
    expect(detail.reminderInfo.reason).toBe("past");
    const res = await api(`/api/teams/${team.id}/events/${event.id}/reminders`, {
      method: "POST",
      cookie: owner.cookie,
    });
    expect(res.status).toBe(409);
  });
});
