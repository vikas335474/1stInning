import { handleHostedRequest } from "../worker/hosted";

function requestForApp(request: Request): Request {
  const url = new URL(request.url);
  if (url.pathname !== "/api" && url.pathname !== "/api/" && url.pathname !== "/api/index") {
    return request;
  }
  const forwarded =
    request.headers.get("x-forwarded-uri") ||
    request.headers.get("x-invoke-path") ||
    request.headers.get("x-matched-path");
  if (!forwarded?.startsWith("/api/")) {
    return request;
  }
  const next = new URL(forwarded, url.origin);
  url.pathname = next.pathname;
  url.search = next.search || url.search;
  return new Request(url, request);
}

async function fetchHandler(request: Request): Promise<Response> {
  try {
    return await handleHostedRequest(requestForApp(request));
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    console.error(message.replace(/postgres(?:ql)?:\/\/\S+/gi, "postgres://[redacted]"));
    return Response.json({ error: "The server could not complete that request." }, { status: 500 });
  }
}

export function GET(request: Request) {
  return fetchHandler(request);
}

export function POST(request: Request) {
  return fetchHandler(request);
}

export function PUT(request: Request) {
  return fetchHandler(request);
}

export function PATCH(request: Request) {
  return fetchHandler(request);
}

export function DELETE(request: Request) {
  return fetchHandler(request);
}

export function HEAD(request: Request) {
  return fetchHandler(request);
}

export function OPTIONS(request: Request) {
  return fetchHandler(request);
}

export default {
  fetch: fetchHandler,
};
