import type { Env } from "../env";

export function isLoopbackRequest(request: Request): boolean {
  try {
    const fromUrl = new URL(request.url, "http://localhost").hostname;
    const hostHeader = request.headers.get("x-forwarded-host") || request.headers.get("host") || "";
    const fromHost = hostHeader.split(",")[0]?.trim().replace(/:\d+$/, "") || "";
    const hostname = /^https?:\/\//i.test(request.url) ? fromUrl : fromHost || fromUrl;
    return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1" || hostname === "[::1]";
  } catch {
    return false;
  }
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
      from: "1stInning <admin@the1stinning.com>",
      to: [input.to],
      subject: input.subject,
      text: input.text,
    }),
  });
  return response.ok;
}
