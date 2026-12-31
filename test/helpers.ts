import { env } from "cloudflare:workers";
import { exports } from "cloudflare:workers";

export async function api(
  path: string,
  init: RequestInit & { cookie?: string } = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (init.cookie) {
    headers.set("Cookie", init.cookie);
  }
  if (!headers.has("Sec-Fetch-Site") && init.method && init.method !== "GET") {
    headers.set("Sec-Fetch-Site", "same-origin");
  }
  return exports.default.fetch(`https://1stinning.test${path}`, {
    ...init,
    headers,
  });
}

export function cookieFrom(response: Response): string {
  const header = response.headers.get("Set-Cookie") ?? "";
  return header.split(";")[0] ?? "";
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function signUp(email: string, name = "Test Coach") {
  const response = await api("/api/auth/signup", {
    method: "POST",
    body: JSON.stringify({ email, name, password: "password12" }),
  });
  const body = await response.json();
  if (response.status !== 202 && response.status !== 503) {
    return { response, cookie: cookieFrom(response), body };
  }
  const token = `verify-${crypto.randomUUID()}`;
  const timestamp = new Date().toISOString();
  await env.DB.prepare("UPDATE pending_signups SET token_hash = ?, updated_at = ? WHERE email = ?")
    .bind(await sha256Hex(token), timestamp, email)
    .run();
  const verified = await api("/api/auth/verify", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
  return { response: verified, cookie: cookieFrom(verified), body: await verified.json() };
}
