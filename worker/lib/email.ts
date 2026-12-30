import type { Env } from "../env";

export function emailConfigured(env: Env): boolean {
  return Boolean(env.RESEND_API_KEY);
}

export function isLocalDev(env: Env): boolean {
  return (env.ENVIRONMENT ?? "development") !== "production";
}

export function isLoopbackRequest(request: Request): boolean {
  const hostname = new URL(request.url).hostname;
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1" || hostname === "[::1]";
}

export function canRevealMagicLink(env: Env, request: Request): boolean {
  return env.MAGIC_LINK_REVEAL === "1" || isLoopbackRequest(request);
}

export async function sendEmail(
  env: Env,
  input: { to: string; subject: string; text: string },
): Promise<boolean> {
  if (!env.RESEND_API_KEY) {
    return false;
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: "1stInning <noreply@1stinning.com>",
      to: [input.to],
      subject: input.subject,
      text: input.text,
    }),
  });
  return response.ok;
}
