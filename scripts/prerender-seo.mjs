import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { alternatives, comparisonRows, homeMeta, sports } from "../shared/marketing.ts";
import { DEFAULT_SITE_ORIGIN } from "../shared/site.ts";

const root = path.dirname(fileURLToPath(import.meta.url));
const origin = (process.env.PUBLIC_SITE_ORIGIN || DEFAULT_SITE_ORIGIN).replace(/\/$/, "");
const outputDirs = ["dist", path.join("dist", "client")]
  .map((dir) => path.join(root, "..", dir))
  .filter((dir) => existsSync(path.join(dir, "index.html")));

if (outputDirs.length === 0) {
  throw new Error("Prerender needs a built index.html in dist or dist/client");
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function pageHtml(shell, pagePath, title, description, heading, lead, extra = "") {
  const canonical = `${origin}${pagePath === "/" ? "/" : pagePath}`;
  const body = `<main>
    <h1>${escapeHtml(heading)}</h1>
    <p>${escapeHtml(lead)}</p>
    ${extra}
    <p><a href="/sign-up">Create free team</a></p>
  </main>`;
  const json = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: title,
    description,
    url: canonical,
  });
  if (!shell.includes('<div id="root"></div>')) {
    throw new Error("Prerender needs a fresh client build. Run vite build first.");
  }
  return shell
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
      `<meta name="description" content="${escapeHtml(description)}" />`,
    )
    .replace(
      "</head>",
      `    <link rel="canonical" href="${canonical}" />
    <meta name="robots" content="index, follow" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:type" content="website" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <script type="application/ld+json">${json}</script>
  </head>`,
    )
    .replace('<div id="root"></div>', `<div id="root">${body}</div>`);
}

async function writePage(dist, pagePath, html) {
  if (pagePath === "/") {
    await writeFile(path.join(dist, "index.html"), html);
    return;
  }
  const dir = path.join(dist, pagePath);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, "index.html"), html);
}

const pages = [
  [
    "/",
    homeMeta.title,
    homeMeta.description,
    "Run the team without paying for RSVPs.",
    "1stInning is team management for coaches, managers, and parents. Unlimited roster, free RSVP, and no ads.",
    "",
  ],
];

for (const [slug, copy] of Object.entries(alternatives)) {
  const rows = comparisonRows
    .map((row) => `<tr><td>${escapeHtml(row.feature)}</td><td>${escapeHtml(row.value)}</td></tr>`)
    .join("");
  pages.push([
    `/alternatives/${slug}`,
    copy.title,
    copy.description,
    copy.heading,
    copy.lead,
    `<table><caption>What the free plan includes</caption><tbody>${rows}</tbody></table>`,
  ]);
}

for (const [slug, copy] of Object.entries(sports)) {
  pages.push([`/sports/${slug}`, copy.title, copy.description, copy.heading, copy.lead, ""]);
}

const clientShell = path.join(root, "..", "dist", "client", "index.html");
const shellSource = existsSync(clientShell) ? clientShell : path.join(outputDirs[0], "index.html");
const shell = await readFile(shellSource, "utf8");

for (const dist of outputDirs) {
  for (const [pagePath, title, description, heading, lead, extra] of pages) {
    await writePage(dist, pagePath, pageHtml(shell, pagePath, title, description, heading, lead, extra));
  }
}

console.log("prerendered public SEO pages");
