import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { publicPaths } from "../shared/marketing.ts";
import { DEFAULT_SITE_ORIGIN } from "../shared/site.ts";

const root = path.dirname(fileURLToPath(import.meta.url));
const origin = (process.env.PUBLIC_SITE_ORIGIN || DEFAULT_SITE_ORIGIN).replace(/\/$/, "");
const outputDirs = [
  path.join(root, "..", "public"),
  path.join(root, "..", "dist"),
  path.join(root, "..", "dist", "client"),
].filter((dir) => dir.endsWith(`${path.sep}public`) || existsSync(dir));

const robots = `User-agent: *
Allow: /
Disallow: /api/
Disallow: /teams
Disallow: /notifications
Disallow: /sign-in
Disallow: /sign-up
Disallow: /magic
Disallow: /magic-link
Disallow: /verify
Disallow: /invite

Sitemap: ${origin}/sitemap.xml
`;

const urls = publicPaths()
  .map((pagePath) => `  <url><loc>${origin}${pagePath === "/" ? "/" : pagePath}</loc></url>`)
  .join("\n");
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;

for (const dir of outputDirs) {
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, "robots.txt"), robots);
  await writeFile(path.join(dir, "sitemap.xml"), sitemap);
}
console.log(`wrote SEO files for ${origin}`);
