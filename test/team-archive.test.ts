import { describe, expect, it } from "vitest";
import { api, signUp } from "./helpers";

async function createTeam(cookie: string, name: string, season = "2026") {
  const created = await api("/api/teams", {
    method: "POST",
    cookie,
    body: JSON.stringify({ name, sport: "soccer", ageGroup: "U12", season }),
  });
  expect(created.status).toBe(201);
  return (await created.json()).team as { id: string };
}

async function addPlayer(cookie: string, teamId: string, name: string, jerseyNumber?: string) {
  const created = await api(`/api/teams/${teamId}/players`, {
    method: "POST",
    cookie,
    body: JSON.stringify({ name, jerseyNumber }),
  });
  expect(created.status).toBe(201);
  return (await created.json()).player as { id: string };
}

describe("archive and season rollover", () => {
  it("archiving frees a free-team slot and is reversible", async () => {
    const owner = await signUp(`arch-${crypto.randomUUID()}@example.com`, "Coach");
    const a = await createTeam(owner.cookie, "Alpha");
    await createTeam(owner.cookie, "Bravo");
    await createTeam(owner.cookie, "Charlie");

    let list = await (await api("/api/teams", { cookie: owner.cookie })).json();
    expect(list.usage.ownedTeams).toBe(3);
    const fourth = await api("/api/teams", {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ name: "Delta", sport: "soccer", ageGroup: "U12", season: "2026" }),
    });
    expect(fourth.status).toBe(403);

    const archived = await api(`/api/teams/${a.id}/archive`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ archived: true }),
    });
    expect(archived.status).toBe(200);
    expect((await archived.json()).team.archivedAt).toBeTruthy();
    list = await (await api("/api/teams", { cookie: owner.cookie })).json();
    expect(list.usage.ownedTeams).toBe(2);

    const delta = await api("/api/teams", {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ name: "Delta", sport: "soccer", ageGroup: "U12", season: "2026" }),
    });
    expect(delta.status).toBe(201);

    const restored = await api(`/api/teams/${a.id}/archive`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ archived: false }),
    });
    expect((await restored.json()).team.archivedAt).toBeNull();
  });

  it("rolls a team over into a new season, copying the roster and archiving the old one", async () => {
    const owner = await signUp(`roll-${crypto.randomUUID()}@example.com`, "Coach");
    const team = await createTeam(owner.cookie, "Rollers", "2026");
    await addPlayer(owner.cookie, team.id, "Maya", "7");
    await addPlayer(owner.cookie, team.id, "Alex", "12");

    const res = await api(`/api/teams/${team.id}/rollover`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ season: "2027", archiveCurrent: true }),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.team.season).toBe("2027");
    expect(body.rosterCopied).toBe(2);
    expect(body.archivedPrevious).toBe(true);

    const roster = (await (await api(`/api/teams/${body.team.id}/players`, { cookie: owner.cookie })).json())
      .players as { name: string }[];
    expect(roster.map((p) => p.name).sort()).toEqual(["Alex", "Maya"]);

    const old = await (await api(`/api/teams/${team.id}`, { cookie: owner.cookie })).json();
    expect(old.team.archivedAt).toBeTruthy();
  });

  it("only the owner can archive a team", async () => {
    const owner = await signUp(`own-${crypto.randomUUID()}@example.com`, "Coach");
    const team = await createTeam(owner.cookie, "Owned");
    const other = await signUp(`other-${crypto.randomUUID()}@example.com`, "Other");
    const res = await api(`/api/teams/${team.id}/archive`, {
      method: "POST",
      cookie: other.cookie,
      body: JSON.stringify({ archived: true }),
    });
    expect([403, 404]).toContain(res.status);
  });
});
