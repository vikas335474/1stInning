import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { api, cookieFrom, signUp } from "./helpers";

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

describe("auth", () => {
  it("signs up, reads the session, and signs out", async () => {
    const email = `signup-${crypto.randomUUID()}@example.com`;
    const pending = await api("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify({ email, name: "Casey Coach", password: "password12" }),
    });
    expect(pending.status).toBe(503);
    expect(cookieFrom(pending)).toBe("");
    const pendingBody = await pending.json();
    expect(JSON.stringify(pendingBody)).not.toMatch(/\/verify\?token=/);

    const earlySignin = await api("/api/auth/signin", {
      method: "POST",
      body: JSON.stringify({ email, password: "password12" }),
    });
    expect(earlySignin.status).toBe(401);

    const { response, cookie, body } = await signUp(email, "Casey Coach");
    expect(response.status).toBe(200);
    expect(body.user.email).toBe(email);
    expect(cookie.startsWith("fi_session=")).toBe(true);

    const stored = await env.DB.prepare("SELECT password_hash FROM users WHERE email = ?")
      .bind(email)
      .first<{ password_hash: string }>();
    expect(stored?.password_hash?.startsWith("pbkdf2$")).toBe(true);
    expect(stored?.password_hash).not.toContain("password12");

    const me = await api("/api/auth/me", { cookie });
    expect(me.status).toBe(200);
    expect((await me.json()).user.email).toBe(email);

    const signout = await api("/api/auth/signout", { method: "POST", cookie });
    expect(signout.status).toBe(200);
    const after = await api("/api/auth/me", { cookie });
    expect(after.status).toBe(200);
    expect((await after.json()).user).toBeNull();
  });

  it("signs in with email and password", async () => {
    const email = `signin-${crypto.randomUUID()}@example.com`;
    await signUp(email);
    const response = await api("/api/auth/signin", {
      method: "POST",
      body: JSON.stringify({ email, password: "password12" }),
    });
    expect(response.status).toBe(200);
    expect(cookieFrom(response).startsWith("fi_session=")).toBe(true);
  });

  it("creates a magic link without returning the sign-in URL", async () => {
    const email = `magic-${crypto.randomUUID()}@example.com`;
    const requested = await api("/api/auth/magic-link", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
    expect(requested.status).toBe(200);
    const payload = await requested.json();
    expect(payload.devLink).toBeUndefined();
    expect(JSON.stringify(payload)).not.toMatch(/\/magic\?token=/);

    const token = `test-${crypto.randomUUID()}`;
    const timestamp = new Date().toISOString();
    await env.DB.prepare(
      "INSERT INTO magic_links (id, email, token_hash, expires_at, consumed_at, created_at, updated_at) VALUES (?, ?, ?, ?, NULL, ?, ?)",
    )
      .bind(
        crypto.randomUUID(),
        email,
        await sha256Hex(token),
        new Date(Date.now() + 20 * 60 * 1000).toISOString(),
        timestamp,
        timestamp,
      )
      .run();
    const consumed = await api("/api/auth/magic-link/consume", {
      method: "POST",
      body: JSON.stringify({ token }),
    });
    expect(consumed.status).toBe(200);
    expect((await consumed.json()).user.email).toBe(email);
  });

  it("refuses cross-site state-changing requests", async () => {
    const response = await api("/api/auth/signin", {
      method: "POST",
      headers: { "Sec-Fetch-Site": "cross-site" },
      body: JSON.stringify({ email: "a@example.com", password: "password12" }),
    });
    expect(response.status).toBe(403);
  });
});

describe("team scoping", () => {
  it("hides another account's team", async () => {
    const owner = await signUp(`owner-${crypto.randomUUID()}@example.com`, "Owner");
    const stranger = await signUp(`stranger-${crypto.randomUUID()}@example.com`, "Stranger");
    const created = await api("/api/teams", {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({
        name: "Northside FC",
        sport: "soccer",
        ageGroup: "U11",
        season: "2026",
      }),
    });
    expect(created.status).toBe(201);
    const team = (await created.json()).team;

    const own = await api(`/api/teams/${team.id}`, { cookie: owner.cookie });
    expect(own.status).toBe(200);

    const hidden = await api(`/api/teams/${team.id}`, { cookie: stranger.cookie });
    expect(hidden.status).toBe(404);

    const roster = await api(`/api/teams/${team.id}/players`, { cookie: stranger.cookie });
    expect(roster.status).toBe(404);
  });

  it("lets a parent read the roster but not change it", async () => {
    const owner = await signUp(`coach-${crypto.randomUUID()}@example.com`, "Coach");
    const parent = await signUp(`parent-${crypto.randomUUID()}@example.com`, "Parent");
    const created = await api("/api/teams", {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({
        name: "Lakeside",
        sport: "basketball",
        ageGroup: "U14",
        season: "2026",
      }),
    });
    const team = (await created.json()).team;
    const inviteResponse = await api(`/api/teams/${team.id}/invites`, {
      method: "POST",
      cookie: owner.cookie,
      body: JSON.stringify({ role: "parent" }),
    });
    expect(inviteResponse.status).toBe(201);
    const invite = await inviteResponse.json();
    const token = invite.inviteUrl.split("/invite/")[1];
    const accepted = await api(`/api/invites/${token}/accept`, {
      method: "POST",
      cookie: parent.cookie,
    });
    expect(accepted.status).toBe(200);

    const readable = await api(`/api/teams/${team.id}/players`, { cookie: parent.cookie });
    expect(readable.status).toBe(200);

    const blocked = await api(`/api/teams/${team.id}/players`, {
      method: "POST",
      cookie: parent.cookie,
      body: JSON.stringify({ name: "Should Fail" }),
    });
    expect(blocked.status).toBe(403);
  });
});

describe("free team limit", () => {
  it("allows three owned teams and rejects the fourth", async () => {
    const coach = await signUp(`limit-${crypto.randomUUID()}@example.com`);
    for (let i = 1; i <= 3; i += 1) {
      const created = await api("/api/teams", {
        method: "POST",
        cookie: coach.cookie,
        body: JSON.stringify({
          name: `Team ${i}`,
          sport: "cricket",
          ageGroup: "U13",
          season: "2026",
        }),
      });
      expect(created.status).toBe(201);
    }
    const fourth = await api("/api/teams", {
      method: "POST",
      cookie: coach.cookie,
      body: JSON.stringify({
        name: "Team 4",
        sport: "cricket",
        ageGroup: "U13",
        season: "2026",
      }),
    });
    expect(fourth.status).toBe(403);
    const body = await fourth.json();
    expect(body.code).toBe("TEAM_LIMIT");
    expect(body.error).toMatch(/3 teams/);

    const metric = await env.DB.prepare(
      "SELECT value FROM usage_metrics WHERE user_id = ? AND metric = ?",
    )
      .bind(coach.body.user.id, "teams_owned")
      .first<{ value: number }>();
    expect(metric?.value).toBe(3);
  });
});
