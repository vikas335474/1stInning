import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { handleHostedRequest } from "../worker/hosted.ts";

const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(root, "..", "dist");
const port = Number(process.env.PORT || "8791");

const types: Record<string, string> = {
  ".css": "text/css",
  ".html": "text/html",
  ".js": "text/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain",
  ".webmanifest": "application/manifest+json",
  ".xml": "application/xml",
};

async function readBody(req: import("node:http").IncomingMessage): Promise<Uint8Array<ArrayBuffer> | undefined> {
  if (req.method === "GET" || req.method === "HEAD") return undefined;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const body = Buffer.concat(chunks);
  if (body.length === 0) return undefined;
  const copy = new Uint8Array(body.length);
  copy.set(body);
  return copy;
}

createServer((req, res) => {
  void (async () => {
    const host = req.headers.host || "127.0.0.1";
    const url = new URL(req.url || "/", `http://${host}`);
    if (url.pathname.startsWith("/api/")) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (value === undefined) continue;
        headers.set(key, Array.isArray(value) ? value.join(", ") : value);
      }
      const request = new Request(url, {
        method: req.method,
        headers,
        body: await readBody(req),
      });
      const response = await handleHostedRequest(request);
      res.statusCode = response.status;
      const cookies = response.headers.getSetCookie();
      response.headers.forEach((value, key) => {
        if (key.toLowerCase() === "set-cookie") return;
        res.setHeader(key, value);
      });
      if (cookies.length > 0) res.setHeader("set-cookie", cookies);
      res.end(Buffer.from(await response.arrayBuffer()));
      return;
    }
    const requested = path.normalize(path.join(dist, url.pathname));
    const nested = path.join(requested, "index.html");
    const file =
      requested.startsWith(dist) && existsSync(requested) && statSync(requested).isFile()
        ? requested
        : nested.startsWith(dist) && existsSync(nested)
          ? nested
          : path.join(dist, "index.html");
    res.setHeader("content-type", types[path.extname(file)] || "application/octet-stream");
    createReadStream(file).pipe(res);
  })().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "request failed");
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ error: "Something went wrong. Try again." }));
    }
  });
}).listen(port, "127.0.0.1", () => {
  console.log(`hosted server http://127.0.0.1:${port}`);
});
