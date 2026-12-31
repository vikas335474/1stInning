import { handleHostedRequest } from "../worker/hosted.ts";

async function call(url: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("content-type")) headers.set("content-type", "application/json");
  if (init.method && init.method !== "GET") headers.set("sec-fetch-site", "same-origin");
  const response = await handleHostedRequest(new Request(url, { ...init, headers }));
  const text = await response.text();
  console.log(init.method || "GET", url, response.status, text);
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error(`Expected JSON from ${url}`);
  }
  return { response, body: JSON.parse(text) as Record<string, unknown> };
}

const health = await call("http://127.0.0.1:8791/api/health");
if (health.response.status !== 200) throw new Error("health failed");

const flags = await call("http://127.0.0.1:8791/api/feature-flags");
if (flags.response.status !== 200) throw new Error("feature flags failed");

let confirmUrl = "";
const originalLog = console.log;
console.log = (...args: unknown[]) => {
  const line = args.map(String).join(" ");
  const match = line.match(/https?:\/\/\S+\/verify\?token=\S+/);
  if (match) confirmUrl = match[0];
  originalLog(...args);
};
const signup = await call("http://127.0.0.1:8791/api/auth/signup", {
  method: "POST",
  body: JSON.stringify({ name: "Casey Coach", email: "casey@example.com", password: "password12" }),
});
console.log = originalLog;
if (signup.response.status !== 202) throw new Error("local signup failed");
if (!confirmUrl) throw new Error("confirmation link was not printed");

const token = new URL(confirmUrl).searchParams.get("token");
const verified = await call("http://127.0.0.1:8791/api/auth/verify", {
  method: "POST",
  body: JSON.stringify({ token }),
});
if (verified.response.status !== 200) throw new Error("verify failed");
const cookie = verified.response.headers.get("set-cookie")?.split(";")[0];
if (!cookie) throw new Error("session cookie missing");

const me = await call("http://127.0.0.1:8791/api/auth/me", { headers: { cookie } });
if (me.response.status !== 200 || (me.body.user as { email?: string } | null)?.email !== "casey@example.com") {
  throw new Error("session lookup failed");
}

const team = await call("http://127.0.0.1:8791/api/teams", {
  method: "POST",
  headers: { cookie },
  body: JSON.stringify({
    name: "Harbor FC",
    sport: "soccer",
    ageGroup: "U12",
    season: "2027",
  }),
});
if (team.response.status !== 201 && team.response.status !== 200) {
  throw new Error(`team create failed: ${team.response.status}`);
}

const remote = await call("https://teams.example/api/auth/signup", {
  method: "POST",
  headers: { origin: "https://teams.example" },
  body: JSON.stringify({ name: "Remote Coach", email: "remote@example.com", password: "password12" }),
});
if (remote.response.status !== 503 || typeof remote.body.error !== "string") {
  throw new Error("hosted signup without email should return a JSON error");
}

console.log("hosted smoke ok");
