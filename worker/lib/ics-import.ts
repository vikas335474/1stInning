// Parse an uploaded iCalendar (.ics) file into plain event records the
// schedule importer can map onto 1stInning's event series and one-off events.
//
// Pure JavaScript: no Node-only modules and no crypto, so it runs unchanged on
// the Cloudflare Worker (D1) and the hosted Node (Postgres) runtimes. Time-zone
// resolution uses the Intl API, which is available on both.

export type IcsRecurrence = {
  freq: string; // DAILY | WEEKLY | MONTHLY | YEARLY | ...
  interval: number; // >= 1
  count: number | null;
  until: string | null; // ISO UTC
  byday: string[]; // e.g. ["MO", "WE"]
};

export type IcsEvent = {
  summary: string | null;
  location: string | null;
  description: string | null;
  start: string | null; // ISO UTC, or null if unparseable
  end: string | null; // ISO UTC, or null
  allDay: boolean;
  recurrence: IcsRecurrence | null;
  // True when a time had no zone in the file and was resolved with the
  // caller's fallback zone, so the preview can warn the coach to check it.
  floatingTime: boolean;
};

export type IcsParseResult = {
  events: IcsEvent[];
  calendarName: string | null;
  // Count of VEVENT blocks we saw but could not read a start time for.
  skipped: number;
};

/** Unfold RFC 5545 folded lines: a line beginning with space or tab continues the previous line. */
function unfoldLines(input: string): string[] {
  const raw = input.replace(/^\uFEFF/, "").split(/\r\n|\n|\r/);
  const lines: string[] = [];
  for (const line of raw) {
    if ((line.startsWith(" ") || line.startsWith("\t")) && lines.length > 0) {
      lines[lines.length - 1] += line.slice(1);
    } else {
      lines.push(line);
    }
  }
  return lines;
}

type PropLine = { name: string; params: Record<string, string>; value: string };

function parsePropLine(line: string): PropLine | null {
  const colon = line.indexOf(":");
  if (colon === -1) return null;
  const head = line.slice(0, colon);
  const value = line.slice(colon + 1);
  const segments = head.split(";");
  const name = segments[0]!.trim().toUpperCase();
  const params: Record<string, string> = {};
  for (let i = 1; i < segments.length; i += 1) {
    const eq = segments[i]!.indexOf("=");
    if (eq === -1) continue;
    const key = segments[i]!.slice(0, eq).trim().toUpperCase();
    params[key] = segments[i]!.slice(eq + 1).trim().replace(/^"|"$/g, "");
  }
  return { name, params, value };
}

function decodeText(value: string): string {
  return value
    .replace(/\\n/gi, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\")
    .trim();
}

/**
 * Offset (ms) of an IANA time zone at a given instant: wall-clock-in-zone minus UTC.
 * e.g. America/New_York in winter returns -18000000 (-5h).
 */
function zoneOffsetMs(instant: number, timeZone: string): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = dtf.formatToParts(new Date(instant));
  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") map[part.type] = Number(part.value);
  }
  let hour = map.hour ?? 0;
  if (hour === 24) hour = 0; // some engines render midnight as 24
  const asUtc = Date.UTC(map.year!, (map.month ?? 1) - 1, map.day ?? 1, hour, map.minute ?? 0, map.second ?? 0);
  return asUtc - instant;
}

/** Convert a wall-clock time in an IANA zone to the UTC instant, correcting for DST. */
function wallTimeToUtc(
  y: number,
  mo: number,
  d: number,
  h: number,
  mi: number,
  s: number,
  timeZone: string,
): number | null {
  const guess = Date.UTC(y, mo - 1, d, h, mi, s);
  if (Number.isNaN(guess)) return null;
  try {
    const offset = zoneOffsetMs(guess, timeZone);
    let utc = guess - offset;
    // One correction pass handles the rare DST-boundary case.
    const offset2 = zoneOffsetMs(utc, timeZone);
    if (offset2 !== offset) utc = guess - offset2;
    return utc;
  } catch {
    return null;
  }
}

type DateTimeResult = { iso: string | null; allDay: boolean; floating: boolean };

/**
 * Parse a DTSTART/DTEND/UNTIL value to an ISO UTC string.
 * Handles: UTC (trailing Z), TZID param (IANA zone), floating (no zone, uses
 * fallbackTz), and date-only values (VALUE=DATE).
 */
export function parseIcsDateTime(prop: PropLine, fallbackTz: string): DateTimeResult {
  const value = prop.value.trim();
  const isDateOnly = prop.params.VALUE === "DATE" || /^\d{8}$/.test(value);
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2}))?(Z)?$/);
  if (!m) return { iso: null, allDay: false, floating: false };
  const [, ys, mos, ds, hs, mis, ss, z] = m;
  const y = Number(ys);
  const mo = Number(mos);
  const d = Number(ds);
  const h = hs ? Number(hs) : 0;
  const mi = mis ? Number(mis) : 0;
  const s = ss ? Number(ss) : 0;
  if (isDateOnly) {
    const utc = Date.UTC(y, mo - 1, d, 0, 0, 0);
    return { iso: new Date(utc).toISOString(), allDay: true, floating: false };
  }
  if (z) {
    const utc = Date.UTC(y, mo - 1, d, h, mi, s);
    return { iso: new Date(utc).toISOString(), allDay: false, floating: false };
  }
  const tzid = prop.params.TZID;
  if (tzid) {
    const utc = wallTimeToUtc(y, mo, d, h, mi, s, tzid);
    if (utc != null) return { iso: new Date(utc).toISOString(), allDay: false, floating: false };
  }
  // Floating time: no zone given. Resolve with the caller's fallback zone and flag it.
  const utc = wallTimeToUtc(y, mo, d, h, mi, s, fallbackTz);
  if (utc == null) return { iso: null, allDay: false, floating: false };
  return { iso: new Date(utc).toISOString(), allDay: false, floating: true };
}

function parseRrule(value: string, fallbackTz: string): IcsRecurrence | null {
  const parts: Record<string, string> = {};
  for (const piece of value.split(";")) {
    const eq = piece.indexOf("=");
    if (eq === -1) continue;
    parts[piece.slice(0, eq).trim().toUpperCase()] = piece.slice(eq + 1).trim();
  }
  const freq = (parts.FREQ ?? "").toUpperCase();
  if (!freq) return null;
  const interval = Math.max(1, Number.parseInt(parts.INTERVAL ?? "1", 10) || 1);
  const count = parts.COUNT ? Math.max(1, Number.parseInt(parts.COUNT, 10) || 0) || null : null;
  let until: string | null = null;
  if (parts.UNTIL) {
    const res = parseIcsDateTime({ name: "UNTIL", params: {}, value: parts.UNTIL }, fallbackTz);
    until = res.iso;
  }
  const byday = parts.BYDAY
    ? parts.BYDAY.split(",")
        .map((day) => day.trim().toUpperCase().replace(/^[+-]?\d+/, ""))
        .filter(Boolean)
    : [];
  return { freq, interval, count, until, byday };
}

// ICS has no notion of our event types, so guess one from the title keywords.
// Defaults to "practice" (the most common recurring session).
export function inferEventType(summary: string | null | undefined): "practice" | "match" | "tournament" {
  const text = (summary ?? "").toLowerCase();
  if (/\btournament\b|\bcup\b|\bfestival\b/.test(text)) return "tournament";
  if (/\bmatch\b|\bgame\b|\bfixture\b|\bvs\.?\b|\bversus\b|\bfriendly\b|\bscrimmage\b/.test(text)) return "match";
  return "practice";
}

// A weekly RRULE maps cleanly onto our weekly event_series (step of 7 days from
// the first start). Anything else — daily, monthly, yearly, every-N-weeks, or a
// multi-day weekly rule — does not fit the weekly-only series model, so those
// import as individual one-off events instead.
export function isWeeklySeries(recurrence: IcsRecurrence | null): boolean {
  if (!recurrence) return false;
  if (recurrence.freq !== "WEEKLY") return false;
  if (recurrence.interval !== 1) return false;
  if (recurrence.byday.length > 1) return false;
  return true;
}

export function parseIcs(input: string, fallbackTz: string): IcsParseResult {
  const lines = unfoldLines(input);
  const events: IcsEvent[] = [];
  let calendarName: string | null = null;
  let skipped = 0;
  let current: Partial<IcsEvent> | null = null;
  let inEvent = false;

  for (const line of lines) {
    const prop = parsePropLine(line);
    if (!prop) continue;
    if (prop.name === "BEGIN" && prop.value.toUpperCase() === "VEVENT") {
      inEvent = true;
      current = { summary: null, location: null, description: null, start: null, end: null, allDay: false, recurrence: null, floatingTime: false };
      continue;
    }
    if (prop.name === "END" && prop.value.toUpperCase() === "VEVENT") {
      if (current && current.start) {
        events.push(current as IcsEvent);
      } else if (inEvent) {
        skipped += 1;
      }
      inEvent = false;
      current = null;
      continue;
    }
    if (!inEvent) {
      if (prop.name === "X-WR-CALNAME" || prop.name === "NAME") calendarName = decodeText(prop.value) || calendarName;
      continue;
    }
    if (!current) continue;
    switch (prop.name) {
      case "SUMMARY":
        current.summary = decodeText(prop.value) || null;
        break;
      case "LOCATION":
        current.location = decodeText(prop.value) || null;
        break;
      case "DESCRIPTION":
        current.description = decodeText(prop.value) || null;
        break;
      case "DTSTART": {
        const res = parseIcsDateTime(prop, fallbackTz);
        current.start = res.iso;
        current.allDay = res.allDay;
        if (res.floating) current.floatingTime = true;
        break;
      }
      case "DTEND": {
        const res = parseIcsDateTime(prop, fallbackTz);
        current.end = res.iso;
        if (res.floating) current.floatingTime = true;
        break;
      }
      case "RRULE":
        current.recurrence = parseRrule(prop.value, fallbackTz);
        break;
      default:
        break;
    }
  }
  return { events, calendarName, skipped };
}
