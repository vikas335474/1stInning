export function nowIso(): string {
  return new Date().toISOString();
}

export function addMs(ms: number): string {
  return new Date(Date.now() + ms).toISOString();
}

export function isExpired(iso: string): boolean {
  return Date.parse(iso) <= Date.now();
}

/**
 * An event's scheduled start is an absolute instant, so comparing it to the
 * current time is time-zone correct for "has this session started yet".
 */
export function hasStarted(startsAt: string | null | undefined, now: number = Date.now()): boolean {
  return typeof startsAt === "string" && startsAt !== "" && Date.parse(startsAt) <= now;
}

/**
 * A completed, eligible session: scheduled (not cancelled) and already started.
 * Only these count toward attendance rates, rankings, and exports. Future or
 * cancelled sessions are treated as drafts.
 */
export function isEligibleSession(
  event: { status?: string | null; startsAt?: string | null } | null | undefined,
  now: number = Date.now(),
): boolean {
  if (!event) return false;
  if (event.status === "cancelled") return false;
  return hasStarted(event.startsAt, now);
}
