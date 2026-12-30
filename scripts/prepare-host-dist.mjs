import { cpSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const clientDir = path.join(root, "..", "dist", "client");
const distDir = path.join(root, "..", "dist");

if (!existsSync(path.join(clientDir, "index.html"))) {
  throw new Error("Client build is missing dist/client/index.html");
}

mkdirSync(distDir, { recursive: true });
cpSync(clientDir, distDir, { recursive: true });

if (!existsSync(path.join(distDir, "index.html"))) {
  throw new Error("Host build is missing dist/index.html");
}
