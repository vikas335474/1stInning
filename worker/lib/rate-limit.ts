import type { Env } from "../env";
import { isLoopbackRequest } from "./email";

const WINDOW_SECONDS = 15 * 60;

function validIp(value: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 64) return null;
  if (!/^[0-9a-fA-F:.]+$/.test(trimmed)) return null;
  return trimmed;
}

export function clientKey(request: Request): string {
  const cloudflareIp = validIp(request.headers.get("CF-Connecting-IP"));
  if (cloudflareIp) return cloudflareIp;

  const realIp = validIp(request.headers.get("X-Real-IP"));
  if (realIp) return realIp;

  const forwarded = request.headers.get("X-Forwarded-For");
  if (forwarded) {
    const hops = forwarded.split(",").map((part) => validIp(part)).filter((part): part is string => Boolean(part));
    const nearest = hops.at(-1);
    if (nearest) return nearest;
  }

  if (isLoopbackRequest(request)) return "local";
  return "unknown";
}

function relaxedLimits(env: Env, request: Request): boolean {
  if (env.ENVIRONMENT !== "development") return false;
  const hostname = new URL(request.url).hostname;
  return isLoopbackRequest(request) || hostname.endsWith(".test");
}

export async function allowAuthAttempt(
  env: Env,
  request: Request,
  bucket: string,
  limit: number,
): Promise<boolean> {
  const max = relaxedLimits(env, request) ? Math.max(limit, 200) : limit;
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
