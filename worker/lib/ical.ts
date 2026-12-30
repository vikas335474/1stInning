type CalendarEvent = {
  id: string;
  title: string | null;
  startsAt: string | null;
  endsAt: string | null;
  location: string | null;
  notes: string | null;
  status: string;
  updatedAt: string;
};

function icsEscape(value: string): string {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replaceAll("\r\n", "\\n")
    .replaceAll("\n", "\\n");
}

function icsDate(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function foldLine(line: string): string {
  if (line.length <= 75) return line;
  const parts = [line.slice(0, 75)];
  let rest = line.slice(75);
  while (rest.length > 0) {
    parts.push(` ${rest.slice(0, 74)}`);
    rest = rest.slice(74);
  }
  return parts.join("\r\n");
}

export function buildTeamCalendar(input: {
  teamName: string;
  events: CalendarEvent[];
}): string {
  const stamp = icsDate(new Date().toISOString()) ?? "19700101T000000Z";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//1stInning//Team Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${icsEscape(input.teamName)}`,
  ];

  for (const event of input.events) {
    const start = icsDate(event.startsAt);
    const end = icsDate(event.endsAt);
    if (!start) continue;
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${event.id}@1stinning`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART:${start}`);
    if (end) lines.push(`DTEND:${end}`);
    lines.push(`SUMMARY:${icsEscape(event.title || "Team event")}`);
    if (event.location) lines.push(`LOCATION:${icsEscape(event.location)}`);
    if (event.notes) lines.push(`DESCRIPTION:${icsEscape(event.notes)}`);
    lines.push(`STATUS:${event.status === "cancelled" ? "CANCELLED" : "CONFIRMED"}`);
    const updated = icsDate(event.updatedAt);
    if (updated) lines.push(`LAST-MODIFIED:${updated}`);
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}
