import { handleHostedRequest } from "../worker/hosted";

type NodeHeaders = Record<string, string | string[] | undefined>;

type NodeRequest = {
  method?: string;
  url?: string;
  headers: NodeHeaders;
  body?: unknown;
  [Symbol.asyncIterator]?: () => AsyncIterator<Uint8Array | string>;
};

type NodeResponse = {
  statusCode: number;
  setHeader(name: string, value: string | string[]): void;
  end(body?: string | Uint8Array): void;
};

function headerValue(value: string | string[] | undefined): string | undefined {
  if (value === undefined) return undefined;
  return Array.isArray(value) ? value.join(", ") : value;
}

function absoluteUrl(rawUrl: string, headers: Headers): string {
  if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
  const host = headers.get("x-forwarded-host") || headers.get("host") || "localhost";
  const proto = headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  const path = rawUrl.startsWith("/") ? rawUrl : `/${rawUrl}`;
  return `${proto}://${host}${path}`;
}

function requestForApp(request: Request): Request {
  const url = new URL(absoluteUrl(request.url, request.headers));
  if (url.pathname !== "/api" && url.pathname !== "/api/" && url.pathname !== "/api/index") {
    if (url.href === request.url) return request;
    return new Request(url, request);
  }
  const forwarded =
    request.headers.get("x-forwarded-uri") ||
    request.headers.get("x-invoke-path") ||
    request.headers.get("x-matched-path") ||
    request.headers.get("x-vercel-original-path");
  if (!forwarded?.startsWith("/api/")) {
    if (url.href === request.url) return request;
    return new Request(url, request);
  }
  const next = new URL(forwarded, url.origin);
  url.pathname = next.pathname;
  url.search = next.search || url.search;
  return new Request(url, request);
}

function safeError(error: unknown): string {
  const message = error instanceof Error ? error.message : "unknown error";
  return message.replace(/postgres(?:ql)?:\/\/\S+/gi, "postgres://[redacted]");
}

async function fetchHandler(request: Request): Promise<Response> {
  try {
    return await handleHostedRequest(requestForApp(request));
  } catch (error) {
    console.error(safeError(error));
    return Response.json({ error: "The server could not complete that request." }, { status: 500 });
  }
}

function isNodeExchange(input: unknown, output: unknown): input is NodeRequest {
  return Boolean(
    output &&
      typeof output === "object" &&
      "setHeader" in output &&
      "end" in output &&
      input &&
      typeof input === "object" &&
      "headers" in input &&
      !(input instanceof Request),
  );
}

async function readNodeBody(req: NodeRequest): Promise<Uint8Array | string | undefined> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === "string" || req.body instanceof Uint8Array) return req.body;
    return JSON.stringify(req.body);
  }
  if (typeof req[Symbol.asyncIterator] !== "function") return undefined;
  const chunks: Uint8Array[] = [];
  for await (const chunk of req as AsyncIterable<Uint8Array | string>) {
    chunks.push(typeof chunk === "string" ? new TextEncoder().encode(chunk) : chunk);
  }
  if (chunks.length === 0) return undefined;
  const size = chunks.reduce((total, chunk) => total + chunk.byteLength, 0);
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

async function nodeHandler(req: NodeRequest, res: NodeResponse): Promise<void> {
  try {
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      const joined = headerValue(value);
      if (joined !== undefined) headers.set(key, joined);
    }
    const method = req.method || "GET";
    const url = absoluteUrl(req.url || "/", headers);
    const rawBody = method === "GET" || method === "HEAD" ? undefined : await readNodeBody(req);
    const body = typeof rawBody === "string" || rawBody === undefined ? rawBody : Buffer.from(rawBody);
    const response = await fetchHandler(
      new Request(url, {
        method,
        headers,
        body,
      }),
    );
    res.statusCode = response.status;
    const cookies = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
    response.headers.forEach((value, key) => {
      if (key.toLowerCase() === "set-cookie") return;
      res.setHeader(key, value);
    });
    if (cookies.length > 0) res.setHeader("set-cookie", cookies);
    res.end(new Uint8Array(await response.arrayBuffer()));
  } catch (error) {
    console.error(safeError(error));
    if (!res.statusCode || res.statusCode < 400) res.statusCode = 500;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ error: "The server could not complete that request." }));
  }
}

async function entry(input: Request | NodeRequest, output?: NodeResponse): Promise<Response | void> {
  if (isNodeExchange(input, output) && output) {
    await nodeHandler(input, output);
    return;
  }
  return fetchHandler(input as Request);
}

entry.fetch = fetchHandler;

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

export const config = {
  runtime: "nodejs",
};

export default entry;
