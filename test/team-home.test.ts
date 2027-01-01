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

describe("team home landing", () => {
  it("returns the next session and past registers needing review", async () => {
    const owner = await signUp(`home-${crypto.randomUUID()}@example.com`, "Coach");
    const team = await createTeam(owner.cookie, "Home FC");

    // Empty team: no players, no next session.
    let home = await (await api(`/api/teams/${team.id}/home`, { cookie: owner.cookie })).json();
    expect(home.summary.hasPlayers).toBe(false);
    expect(home.nextSession).toBe(null);
    expect(home.generatedAt).toBeTruthy();

    await addPlayer(owner.cookie, team.id, "Maya");
    const future = await createEvent(owner.cookie, team.id, { type: "practice", title: "Next week", ...window(5) });
    await createEvent(owner.cookie, team.id, { type: "match", title: "Last week", ...window(-5) });

    home = await (await api(`/api/teams/${team.id}/home`, { cookie: owner.cookie })).json();
    expect(home.nextSession.id).toBe(future.id);
    expect(home.nextSession.rosterSize).toBe(1);
    expect(home.reviewNeeded.length).toBe(1); // the past match has no attendance marked
    expect(home.reviewNeeded[0].title).toBe("Last week");
  });
});
