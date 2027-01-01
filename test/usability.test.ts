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

describe("CSV roster import", () => {
  it("previews, imports, skips duplicates, and reports bad rows", async () => {
    const owner = await signUp(`imp-${crypto.randomUUID()}@example.com`, "Coach");
    const team = await createTeam(owner.cookie, "Import FC");
    await addPlayer(owner.cookie, team.id, "Maya Chen", "7");

    const csv = [
      "name,jersey_number,position,guardian_email",
      "Maya Chen,7,Forward,", // duplicate of existing (name + jersey)
      "Alex Kim,12,Midfield,parent@example.com",
      ",9,Defender,", // missing name -> error
      "Sam Lee,3,Keeper,not-an-email", // bad email -> error
    ].join("\n");

    const previewRes = await api(`/api/teams/${team.id}/players/import`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ csv, preview: true }),
    });
    expect(previewRes.status).toBe(200);
    const preview = (await previewRes.json()).preview;
    expect(preview.total).toBe(4);
    expect(preview.valid).toBe(2); // Maya (dup) + Alex
    expect(preview.duplicates).toBe(1);
    expect(preview.willAdd).toBe(1); // only Alex, duplicate skipped
    expect(preview.errors.length).toBe(2);

    const importRes = await api(`/api/teams/${team.id}/players/import`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ csv }),
    });
    expect(importRes.status).toBe(200);
    const imported = (await importRes.json()).imported;
    expect(imported.added).toBe(1);

    const rosterRes = await api(`/api/teams/${team.id}/players`, { cookie: owner.cookie });
    const roster = (await rosterRes.json()).players as { name: string }[];
    expect(roster.map((p) => p.name).sort()).toEqual(["Alex Kim", "Maya Chen"]);
  });

  it("rejects a file with no name column", async () => {
    const owner = await signUp(`imp2-${crypto.randomUUID()}@example.com`, "Coach");
    const team = await createTeam(owner.cookie, "NoHeader FC");
    const res = await api(`/api/teams/${team.id}/players/import`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ csv: "jersey,position\n7,Forward" }),
    });
    expect(res.status).toBe(400);
  });
});

describe("smarter reminder controls", () => {
  it("reports a reachable count and channel, and dedupes repeated clicks", async () => {
    const owner = await signUp(`rem-${crypto.randomUUID()}@example.com`, "Coach");
    const team = await createTeam(owner.cookie, "Remind FC");
    await addPlayer(owner.cookie, team.id, "Maya");
    // A future event so a reminder makes sense.
    const event = await createEvent(owner.cookie, team.id, { type: "practice", title: "Nets", ...window(2) });

    let detailRes = await api(`/api/teams/${team.id}/events/${event.id}`, { cookie: owner.cookie });
    let detail = await detailRes.json();
    // No one but the owner (who has responded to nothing) — owner is excluded as self,
    // and the player has no linked account and no email, so nobody is reachable.
    expect(detail.reminderInfo.reachableCount).toBe(0);
    expect(detail.reminderInfo.canRemind).toBe(false);
    expect(detail.reminderInfo.reason).toBe("none");

    // Add a reachable player via a roster email.
    await api(`/api/teams/${team.id}/players`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ name: "Sam", guardianEmail: "sam-parent@example.com" }),
    });
    detailRes = await api(`/api/teams/${team.id}/events/${event.id}`, { cookie: owner.cookie });
    detail = await detailRes.json();
    expect(detail.reminderInfo.reachableCount).toBe(1);
    expect(detail.reminderInfo.canRemind).toBe(true);
    expect(detail.reminderInfo.channels).toContain("email");

    const first = await api(`/api/teams/${team.id}/events/${event.id}/reminders`, {
      method: "POST",
      cookie: owner.cookie,
    });
    const firstBody = await first.json();
    expect(firstBody.reminder.stored).toBe(1);
    expect(firstBody.reminder.skipped).toBeFalsy();

    // A second click within the minute is ignored to avoid duplicate sends.
    const second = await api(`/api/teams/${team.id}/events/${event.id}/reminders`, {
      method: "POST",
      cookie: owner.cookie,
    });
    const secondBody = await second.json();
    expect(secondBody.reminder.skipped).toBe(true);
    expect(secondBody.reminder.stored).toBe(0);
  });

  it("refuses a reminder once the session has started", async () => {
    const owner = await signUp(`rem2-${crypto.randomUUID()}@example.com`, "Coach");
    const team = await createTeam(owner.cookie, "Past FC");
    await api(`/api/teams/${team.id}/players`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ name: "Sam", guardianEmail: "sam2@example.com" }),
    });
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

describe("team home landing", () => {
  it("returns the next session and past registers needing review", async () => {
    const owner = await signUp(`home-${crypto.randomUUID()}@example.com`, "Coach");
    const team = await createTeam(owner.cookie, "Home FC");

    // Empty team: next setup step is to add players.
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

describe("archive and season rollover", () => {
  it("archiving frees a free-team slot and is reversible", async () => {
    const owner = await signUp(`arch-${crypto.randomUUID()}@example.com`, "Coach");
    const a = await createTeam(owner.cookie, "Alpha");
    await createTeam(owner.cookie, "Bravo");
    await createTeam(owner.cookie, "Charlie");

    // At the free limit of 3.
    let list = await (await api("/api/teams", { cookie: owner.cookie })).json();
    expect(list.usage.ownedTeams).toBe(3);
    const fourth = await api("/api/teams", {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ name: "Delta", sport: "soccer", ageGroup: "U12", season: "2026" }),
    });
    expect(fourth.status).toBe(403);

    // Archive one; the slot frees up.
    const archived = await api(`/api/teams/${a.id}/archive`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ archived: true }),
    });
    expect(archived.status).toBe(200);
    expect((await archived.json()).team.archivedAt).toBeTruthy();
    list = await (await api("/api/teams", { cookie: owner.cookie })).json();
    expect(list.usage.ownedTeams).toBe(2);

    // Now a new team is allowed again.
    const delta = await api("/api/teams", {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ name: "Delta", sport: "soccer", ageGroup: "U12", season: "2026" }),
    });
    expect(delta.status).toBe(201);

    // Restore the archived team.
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

    // New team has the same roster.
    const roster = (await (await api(`/api/teams/${body.team.id}/players`, { cookie: owner.cookie })).json())
      .players as { name: string }[];
    expect(roster.map((p) => p.name).sort()).toEqual(["Alex", "Maya"]);

    // The old team is archived.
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
    // A non-member is a 404; a member who is not owner would be 403. Either way, not allowed.
    expect([403, 404]).toContain(res.status);
  });
});
