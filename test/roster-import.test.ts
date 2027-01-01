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

async function addPlayer(cookie: string, teamId: string, name: string, jerseyNumber?: string) {
  const created = await api(`/api/teams/${teamId}/players`, {
    method: "POST",
    cookie,
    body: JSON.stringify({ name, jerseyNumber }),
  });
  expect(created.status).toBe(201);
  return (await created.json()).player as { id: string };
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

  it("re-imports a quoted file exported from the roster and keeps \\r\\n and commas intact", async () => {
    const owner = await signUp(`imp3-${crypto.randomUUID()}@example.com`, "Coach");
    const team = await createTeam(owner.cookie, "Quoted FC");
    // \r\n endings, a quoted field containing a comma, doubled quotes.
    const csv = 'name,notes\r\n"Lee, Sam","say ""hi"""\r\nPat,\r\n';
    const res = await api(`/api/teams/${team.id}/players/import`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ csv }),
    });
    expect(res.status).toBe(200);
    expect((await res.json()).imported.added).toBe(2);
    const roster = (await (await api(`/api/teams/${team.id}/players`, { cookie: owner.cookie })).json())
      .players as { name: string; notes: string | null }[];
    const lee = roster.find((p) => p.name === "Lee, Sam");
    expect(lee).toBeTruthy();
    expect(lee?.notes).toBe('say "hi"');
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
