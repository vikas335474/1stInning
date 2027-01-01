import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { faqs } from "../shared/faq.ts";
import { blogMeta, blogPosts } from "../shared/blog.ts";
import { comparisonRows, features, guides, homeMeta, sports } from "../shared/marketing.ts";
import { legalDocs } from "../shared/legal.ts";
import { DEFAULT_SITE_ORIGIN } from "../shared/site.ts";
import { walkthroughMeta, walkthroughSteps } from "../shared/walkthrough.ts";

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

function jsonLd(value) {
  return JSON.stringify(value).replaceAll("<", "\\u003c");
}

function pageHtml(shell, pagePath, title, description, heading, lead, extra = "", schema = null) {
  const canonical = `${origin}${pagePath === "/" ? "/" : pagePath}`;
  const image = `${origin}/brand/hero.webp`;
  const body = `<main>
    <nav aria-label="Breadcrumb"><a href="/">1stInning</a>${pagePath === "/" ? "" : ` / <span>${escapeHtml(heading)}</span>`}</nav>
    <h1>${escapeHtml(heading)}</h1>
    <p>${escapeHtml(lead)}</p>
    ${extra}
    <p><a href="/walkthrough">How 1stInning works</a></p>
    <p><a href="/faq">Questions</a></p>
    <p><a href="/sign-up">Create free team</a></p>
  </main>`;
  const json = jsonLd(
    schema ?? {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: title,
      description,
      url: canonical,
    },
  );
  if (!shell.includes('<div id="root"></div>')) {
    throw new Error("Prerender needs a fresh client build. Run vite build first.");
  }
  return shell
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/>/s,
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
    <meta property="og:image" content="${image}" />
    <meta property="og:image:alt" content="A coach talking with young players on a grass pitch" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${image}" />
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

const homeSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: "1stInning",
      url: origin,
      logo: `${origin}/icon-512.png`,
    },
    {
      "@type": "SoftwareApplication",
      name: "1stInning",
      applicationCategory: "SportsApplication",
      operatingSystem: "Web",
      url: origin,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      description: homeMeta.description,
      featureList: ["Unlimited roster", "Schedule and RSVP", "Attendance", "Team notices", "Calendar export"],
    },
    {
      "@type": "WebPage",
      name: homeMeta.title,
      description: homeMeta.description,
      url: `${origin}/`,
    },
  ],
};

const pages = [
  [
    "/",
    homeMeta.title,
    homeMeta.description,
    "Run the team without paying for RSVPs.",
    "1stInning is team management for coaches, managers, and parents. Unlimited roster, free RSVP, and no ads.",
    `<p>Free plan for volunteer coaches: roster, schedule, RSVP, attendance, and team notes.</p>`,
    homeSchema,
  ],
  [
    "/walkthrough",
    walkthroughMeta.title,
    walkthroughMeta.description,
    walkthroughMeta.heading,
    walkthroughMeta.lead,
    `<ol>${walkthroughSteps
      .map(
        (step) =>
          `<li id="${escapeHtml(step.id)}"><h2>${escapeHtml(step.title)}</h2><p>${escapeHtml(step.who)}</p><p>${escapeHtml(step.see)}</p><p>${escapeHtml(step.doThis)}</p><p>${escapeHtml(step.next)}</p></li>`,
      )
      .join("")}</ol>`,
    {
      "@context": "https://schema.org",
      "@type": "HowTo",
      name: walkthroughMeta.heading,
      description: walkthroughMeta.description,
      step: walkthroughSteps.map((step, index) => ({
        "@type": "HowToStep",
        position: index + 1,
        name: step.title,
        text: `${step.doThis} ${step.next}`,
        url: `${origin}/walkthrough#${step.id}`,
      })),
    },
  ],
  [
    "/faq",
    "Questions about free team management | 1stInning",
    "Answers for coaches and families: the free plan, RSVP, roster contacts, and the first week with a team.",
    "Answers for coaches and families",
    "Short answers about the free plan, RSVP, roster contacts, and the first week with a team.",
    faqs.map((item) => `<section><h2>${escapeHtml(item.question)}</h2><p>${escapeHtml(item.answer)}</p></section>`).join(""),
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      })),
    },
  ],
];

pages.push([
  "/blog",
  blogMeta.title,
  blogMeta.description,
  blogMeta.heading,
  blogMeta.lead,
  `<ul>${blogPosts
    .map(
      (post) =>
        `<li><a href="/blog/${escapeHtml(post.slug)}"><h2>${escapeHtml(post.heading)}</h2></a><p>${escapeHtml(post.description)}</p></li>`,
    )
    .join("")}</ul>`,
  {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: blogMeta.heading,
    description: blogMeta.description,
    url: `${origin}/blog`,
    blogPost: blogPosts.map((post) => ({
      "@type": "BlogPosting",
      headline: post.heading,
      description: post.description,
      datePublished: post.date,
      dateModified: post.updated ?? post.date,
      author: { "@type": "Organization", name: post.author },
      url: `${origin}/blog/${post.slug}`,
    })),
  },
]);

for (const post of blogPosts) {
  const article = post.sections
    .map(
      (section) =>
        `${section.heading ? `<h2>${escapeHtml(section.heading)}</h2>` : ""}${section.paragraphs
          .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
          .join("")}`,
    )
    .join("");
  pages.push([
    `/blog/${post.slug}`,
    post.title,
    post.description,
    post.heading,
    post.lead,
    `<p><time datetime="${escapeHtml(post.date)}">${escapeHtml(post.date)}</time> · ${escapeHtml(post.author)}</p>${article}`,
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: post.heading,
      description: post.description,
      datePublished: post.date,
      dateModified: post.updated ?? post.date,
      author: { "@type": "Organization", name: post.author },
      publisher: {
        "@type": "Organization",
        name: "1stInning",
        logo: { "@type": "ImageObject", url: `${origin}/icon-512.png` },
      },
      image: `${origin}/brand/hero.webp`,
      mainEntityOfPage: `${origin}/blog/${post.slug}`,
      url: `${origin}/blog/${post.slug}`,
    },
  ]);
}

for (const [slug, copy] of Object.entries(guides)) {
  const points = copy.points
    .map((point) => `<section><h2>${escapeHtml(point.title)}</h2><p>${escapeHtml(point.body)}</p></section>`)
    .join("");
  pages.push([`/guides/${slug}`, copy.title, copy.description, copy.heading, copy.lead, points]);
}

for (const [slug, copy] of Object.entries(features)) {
  const rows = comparisonRows
    .map((row) => `<tr><td>${escapeHtml(row.feature)}</td><td>${escapeHtml(row.value)}</td></tr>`)
    .join("");
  pages.push([
    `/features/${slug}`,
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

for (const doc of legalDocs) {
  const sections = doc.sections
    .map(
      (section) =>
        `<section><h2>${escapeHtml(section.heading)}</h2>${section.body
          .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
          .join("")}</section>`,
    )
    .join("");
  pages.push([
    doc.path,
    doc.title,
    doc.description,
    doc.heading,
    doc.lead,
    `${sections}<p>Last updated ${escapeHtml(doc.updated)}.</p>`,
  ]);
}

const clientShell = path.join(root, "..", "dist", "client", "index.html");
const shellSource = existsSync(clientShell) ? clientShell : path.join(outputDirs[0], "index.html");
const shell = await readFile(shellSource, "utf8");

for (const dist of outputDirs) {
  for (const [pagePath, title, description, heading, lead, extra, schema] of pages) {
    await writePage(dist, pagePath, pageHtml(shell, pagePath, title, description, heading, lead, extra, schema));
  }
}

console.log("prerendered public SEO pages");
