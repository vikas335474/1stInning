export function nowIso(): string {
  return new Date().toISOString();
}

export function addMs(ms: number): string {
  return new Date(Date.now() + ms).toISOString();
}

export function isExpired(iso: string): boolean {
  return Date.parse(iso) <= Date.now();
}
