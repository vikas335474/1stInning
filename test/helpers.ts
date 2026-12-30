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

export async function signUp(email: string, name = "Test Coach") {
  const response = await api("/api/auth/signup", {
    method: "POST",
    body: JSON.stringify({ email, name, password: "password12" }),
  });
  return { response, cookie: cookieFrom(response), body: await response.json() };
}
