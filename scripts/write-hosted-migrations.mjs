import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(root, "..", "migrations");
const files = (await readdir(dir)).filter((file) => file.endsWith(".sql")).sort();
const entries = [];
for (const file of files) {
  entries.push({
    name: file,
    sql: await readFile(path.join(dir, file), "utf8"),
  });
}

const output = `export const hostedMigrations = ${JSON.stringify(entries, null, 2)} as const;\n`;
await writeFile(path.join(root, "..", "worker", "lib", "hosted-migrations.ts"), output);
console.log(`wrote ${entries.length} hosted migrations`);
