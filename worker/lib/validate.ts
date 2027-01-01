const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const email = value.trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return null;
  }
  return email;
}

export function requiredString(value: unknown, max = 120): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) {
    return null;
  }
  return trimmed;
}

export function optionalString(value: unknown, max = 240): string | null {
  if (value == null || value === "") {
    return null;
  }
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.length > max) {
    return null;
  }
  return trimmed;
}

const COMMON_PASSWORDS = new Set([
  "password",
  "password1",
  "password123",
  "1234567890",
  "qwertyuiop",
  "letmein123",
  "iloveyou12",
]);

export function passwordProblem(value: unknown): string | null {
  if (typeof value !== "string" || value.length < 10 || value.length > 200) {
    return "Use at least 10 characters, with a letter and a number.";
  }
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) {
    return "Use at least 10 characters, with a letter and a number.";
  }
  if (COMMON_PASSWORDS.has(value.toLowerCase())) {
    return "Choose a less common password.";
  }
  return null;
}

export function passwordOk(value: unknown): value is string {
  return passwordProblem(value) === null;
}

export function optionalEmail(value: unknown): string | null | undefined {
  if (value == null || value === "") return null;
  return normalizeEmail(value) ?? undefined;
}

export function optionalPhone(value: unknown): string | null | undefined {
  if (value == null || value === "") return null;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > 32 || !/^[+0-9()\-.\s]+$/.test(trimmed)) return undefined;
  return trimmed;
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {};
  }
  return body as Record<string, unknown>;
}
