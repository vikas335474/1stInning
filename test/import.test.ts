import { describe, expect, it } from "vitest";
import { inferEventType, isWeeklySeries, parseIcs } from "../worker/lib/ics-import";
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

function ics(body: string): string {
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//test//EN", body, "END:VCALENDAR"].join("\r\n");
}

describe("parseIcs", () => {
  it("reads a UTC event and a weekly RRULE with COUNT", () => {
    const text = ics(
      [
        "BEGIN:VEVENT",
        "SUMMARY:Monday Practice",
        "DTSTART:20270111T180000Z",
        "DTEND:20270111T193000Z",
        "LOCATION:Field 2",
        "RRULE:FREQ=WEEKLY;COUNT=6",
        "END:VEVENT",
      ].join("\r\n"),
    );
    const result = parseIcs(text, "UTC");
    expect(result.events).toHaveLength(1);
    const ev = result.events[0]!;
    expect(ev.summary).toBe("Monday Practice");
    expect(ev.location).toBe("Field 2");
    expect(ev.start).toBe("2027-01-11T18:00:00.000Z");
    expect(ev.end).toBe("2027-01-11T19:30:00.000Z");
    expect(ev.recurrence).toEqual({ freq: "WEEKLY", interval: 1, count: 6, until: null, byday: [] });
    expect(isWeeklySeries(ev.recurrence)).toBe(true);
    expect(ev.floatingTime).toBe(false);
  });

  it("resolves a TZID wall-clock time to UTC", () => {
    const text = ics(
      [
        "BEGIN:VEVENT",
        "SUMMARY:Match vs Rivers",
        "DTSTART;TZID=America/New_York:20270115T090000",
        "DTEND;TZID=America/New_York:20270115T103000",
        "END:VEVENT",
      ].join("\r\n"),
    );
    const ev = parseIcs(text, "UTC").events[0]!;
    // 09:00 in America/New_York (EST, -5) is 14:00 UTC.
    expect(ev.start).toBe("2027-01-15T14:00:00.000Z");
    expect(ev.floatingTime).toBe(false);
    expect(inferEventType(ev.summary)).toBe("match");
  });

  it("flags a floating time and resolves it with the fallback zone", () => {
    const text = ics(
      ["BEGIN:VEVENT", "SUMMARY:Open gym", "DTSTART:20270115T090000", "END:VEVENT"].join("\r\n"),
    );
    const ev = parseIcs(text, "America/New_York").events[0]!;
    expect(ev.floatingTime).toBe(true);
    expect(ev.start).toBe("2027-01-15T14:00:00.000Z");
  });

  it("does not treat a monthly or every-other-week rule as a weekly series", () => {
    expect(isWeeklySeries({ freq: "MONTHLY", interval: 1, count: null, until: null, byday: [] })).toBe(false);
    expect(isWeeklySeries({ freq: "WEEKLY", interval: 2, count: null, until: null, byday: [] })).toBe(false);
    expect(isWeeklySeries({ freq: "WEEKLY", interval: 1, count: null, until: null, byday: ["MO", "WE"] })).toBe(false);
    expect(isWeeklySeries({ freq: "WEEKLY", interval: 1, count: null, until: null, byday: ["MO"] })).toBe(true);
  });

  it("unfolds long folded lines", () => {
    const text = ics(
      ["BEGIN:VEVENT", "SUMMARY:Very long\r\n  title here", "DTSTART:20270115T090000Z", "END:VEVENT"].join("\r\n"),
    );
    const ev = parseIcs(text, "UTC").events[0]!;
    expect(ev.summary).toBe("Very long title here");
  });
});

describe("roster import column mapping", () => {
  it("imports a file with unrecognized headers using a supplied mapping", async () => {
    const { cookie } = await signUp(`roster-${crypto.randomUUID()}@test.dev`);
    const team = await createTeam(cookie, "Mappers");
    const csv = "Athlete,Shirt,Contact Cell\nMaya Chen,7,5551234567\nAlex Kim,12,5552223333";

    // Auto-detect cannot find a name column, so preview returns the headers to map.
    const autoPreview = await api(`/api/teams/${team.id}/players/import`, {
      method: "POST",
      cookie,
      body: JSON.stringify({ csv, preview: true }),
    });
    expect(autoPreview.status).toBe(400); // no recognizable "name" column

    const mapping = ["name", "jerseyNumber", "phone"];
    const preview = await api(`/api/teams/${team.id}/players/import`, {
      method: "POST",
      cookie,
      body: JSON.stringify({ csv, preview: true, mapping }),
    });
    expect(preview.status).toBe(200);
    const previewBody = await preview.json();
    expect(previewBody.preview.headers).toEqual(["Athlete", "Shirt", "Contact Cell"]);
    expect(previewBody.preview.mapping).toEqual(["name", "jerseyNumber", "phone"]);
    expect(previewBody.preview.willAdd).toBe(2);

    const apply = await api(`/api/teams/${team.id}/players/import`, {
      method: "POST",
      cookie,
      body: JSON.stringify({ csv, mapping }),
    });
    expect(apply.status).toBe(200);
    expect((await apply.json()).imported.added).toBe(2);

    const roster = await api(`/api/teams/${team.id}/players`, { cookie });
    const players = (await roster.json()).players as { name: string; jerseyNumber: string | null; phone?: string | null }[];
    expect(players.map((p) => p.name).sort()).toEqual(["Alex Kim", "Maya Chen"]);
    const maya = players.find((p) => p.name === "Maya Chen")!;
    expect(maya.jerseyNumber).toBe("7");
  });

  it("rejects a mapping that sends two columns to the same field", async () => {
    const { cookie } = await signUp(`roster2-${crypto.randomUUID()}@test.dev`);
    const team = await createTeam(cookie, "Dupe map");
    const csv = "A,B\nMaya,Chen";
    const res = await api(`/api/teams/${team.id}/players/import`, {
      method: "POST",
      cookie,
      body: JSON.stringify({ csv, preview: true, mapping: ["name", "name"] }),
    });
    expect(res.status).toBe(400);
  });
});

describe("schedule import from ics", () => {
  it("previews and imports a weekly series plus a one-off", async () => {
    const { cookie } = await signUp(`sched-${crypto.randomUUID()}@test.dev`);
    const team = await createTeam(cookie, "Importers");
    const text = ics(
      [
        "BEGIN:VEVENT",
        "SUMMARY:Tuesday Practice",
        "DTSTART:20270112T180000Z",
        "DTEND:20270112T193000Z",
        "RRULE:FREQ=WEEKLY;COUNT=4",
        "END:VEVENT",
        "BEGIN:VEVENT",
        "SUMMARY:League Match",
        "DTSTART:20270118T140000Z",
        "DTEND:20270118T160000Z",
        "END:VEVENT",
      ].join("\r\n"),
    );

    const preview = await api(`/api/teams/${team.id}/events/import`, {
      method: "POST",
      cookie,
      body: JSON.stringify({ ics: text, preview: true, timeZone: "UTC" }),
    });
    expect(preview.status).toBe(200);
    const pbody = (await preview.json()).preview;
    expect(pbody.series).toBe(1);
    expect(pbody.singles).toBe(1);
    expect(pbody.totalEvents).toBe(5); // 4 weekly + 1 one-off

    const apply = await api(`/api/teams/${team.id}/events/import`, {
      method: "POST",
      cookie,
      body: JSON.stringify({ ics: text, timeZone: "UTC" }),
    });
    expect(apply.status).toBe(200);
    const abody = (await apply.json()).imported;
    expect(abody.seriesCreated).toBe(1);
    expect(abody.eventsCreated).toBe(5);

    const list = await api(`/api/teams/${team.id}/events?includePast=1`, { cookie });
    const events = (await list.json()).events as { title: string; seriesId: string | null; typeLabel: string }[];
    expect(events.length).toBe(5);
    expect(events.filter((e) => e.seriesId).length).toBe(4);
    const match = events.find((e) => e.title === "League Match");
    expect(match).toBeTruthy();
    expect(match!.seriesId).toBeNull();
  });

  it("rejects a calendar with no events", async () => {
    const { cookie } = await signUp(`sched2-${crypto.randomUUID()}@test.dev`);
    const team = await createTeam(cookie, "Empty cal");
    const res = await api(`/api/teams/${team.id}/events/import`, {
      method: "POST",
      cookie,
      body: JSON.stringify({ ics: ics(""), preview: true }),
    });
    expect(res.status).toBe(400);
  });
});
