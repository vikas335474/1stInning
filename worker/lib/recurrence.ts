import { MAX_SERIES_OCCURRENCES, WEEK_MS } from "../../shared/events";

export function parseIso(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) {
    return null;
  }
  return new Date(ms).toISOString();
}

export function weeklyOccurrenceStarts(
  firstStartIso: string,
  untilIso: string | null,
  count: number | null,
): string[] {
  const start = Date.parse(firstStartIso);
  const until = untilIso ? Date.parse(untilIso) : null;
  const limit = Math.min(count ?? MAX_SERIES_OCCURRENCES, MAX_SERIES_OCCURRENCES);
  const starts: string[] = [];
  for (let index = 0; index < limit; index += 1) {
    const time = start + index * WEEK_MS;
    if (until != null && time > until) {
      break;
    }
    starts.push(new Date(time).toISOString());
  }
  return starts;
}

export function parseOccurrenceCount(value: unknown): number | null {
  if (value == null || value === "") {
    return null;
  }
  const count = typeof value === "number" ? value : Number.parseInt(String(value), 10);
  if (!Number.isInteger(count) || count < 1 || count > MAX_SERIES_OCCURRENCES) {
    return null;
  }
  return count;
}
