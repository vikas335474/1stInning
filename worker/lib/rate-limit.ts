import type { Env } from "../env";

const WINDOW_SECONDS = 15 * 60;

function clientKey(request: Request): string {
  return request.headers.get("CF-Connecting-IP") || "local";
}

export async function allowAuthAttempt(
  env: Env,
  request: Request,
  bucket: string,
  limit: number,
): Promise<boolean> {
  const max = env.ENVIRONMENT === "production" ? limit : Math.max(limit, 200);
  const key = `rl:${bucket}:${clientKey(request)}`;
  const current = Number((await env.SESSIONS.get(key)) ?? "0");
  if (Number.isFinite(current) && current >= max) {
    return false;
  }
  await env.SESSIONS.put(key, String((Number.isFinite(current) ? current : 0) + 1), {
    expirationTtl: WINDOW_SECONDS,
  });
  return true;
}
