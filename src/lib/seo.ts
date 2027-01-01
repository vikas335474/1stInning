import { useEffect } from "react";
import { features, guides, homeMeta, sports } from "../../shared/marketing";
import { blogMeta, blogPostBySlug, blogPosts } from "../../shared/blog";
import { legalBySlug } from "../../shared/legal";
import { faqs } from "../../shared/faq";
import { DEFAULT_SITE_ORIGIN } from "../../shared/site";
import { walkthroughMeta, walkthroughSteps } from "../../shared/walkthrough";

export type PageMeta = {
  title: string;
  description: string;
  path: string;
  index: boolean;
};

function upsertMeta(selector: string, attributes: Record<string, string>, content: string) {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement("meta");
    document.head.append(element);
  }
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  element.setAttribute("content", content);
}

function upsertCanonical(href: string) {
  let element = document.head.querySelector('link[rel="canonical"]');
  if (!element) {
    element = document.createElement("link");
    element.setAttribute("rel", "canonical");
    document.head.append(element);
  }
  element.setAttribute("href", href);
}

function upsertJsonLd(id: string, data: unknown) {
  let element = document.getElementById(id);
  if (!element) {
    element = document.createElement("script");
    element.id = id;
    element.setAttribute("type", "application/ld+json");
    document.head.append(element);
  }
  element.textContent = JSON.stringify(data);
}

export function normalizePath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.replace(/\/+$/, "");
  }
  return pathname || "/";
}

export function metaForPath(rawPathname: string): PageMeta {
  const pathname = normalizePath(rawPathname);
  if (pathname === "/") {
    return { ...homeMeta, path: "/", index: true };
  }
  if (pathname === "/walkthrough") {
    return { title: walkthroughMeta.title, description: walkthroughMeta.description, path: pathname, index: true };
  }
  if (pathname === "/faq") {
    return {
      title: "Questions about free team management | 1stInning",
      description:
        "Answers for coaches and families: the free plan, RSVP, roster contacts, and the first week with a team.",
      path: pathname,
      index: true,
    };
  }
  const legalSlug = pathname.match(/^\/(privacy|terms|support)$/)?.[1];
  if (legalSlug && legalBySlug[legalSlug]) {
    const doc = legalBySlug[legalSlug];
    return { title: doc.title, description: doc.description, path: pathname, index: true };
  }
  if (pathname === "/blog") {
    return { title: blogMeta.title, description: blogMeta.description, path: pathname, index: true };
  }
  const postSlug = pathname.match(/^\/blog\/([^/]+)$/)?.[1];
  if (postSlug && blogPostBySlug(postSlug)) {
    const post = blogPostBySlug(postSlug)!;
    return { title: post.title, description: post.description, path: pathname, index: true };
  }
  if (pathname.startsWith("/blog/")) {
    return {
      title: "Post not found | 1stInning",
      description: "That 1stInning blog post is not available.",
      path: pathname,
      index: false,
    };
  }
  const guide = pathname.match(/^\/guides\/([^/]+)$/)?.[1];
  if (guide && guides[guide]) {
    const copy = guides[guide];
    return { title: copy.title, description: copy.description, path: pathname, index: true };
  }
  if (pathname.startsWith("/guides/")) {
    return {
      title: "Guide not found | 1stInning",
      description: "That 1stInning guide is not available.",
      path: pathname,
      index: false,
    };
  }
  const feature = pathname.match(/^\/features\/([^/]+)$/)?.[1];
  if (feature && features[feature]) {
    const copy = features[feature];
    return { title: copy.title, description: copy.description, path: pathname, index: true };
  }
  const sport = pathname.match(/^\/sports\/([^/]+)$/)?.[1];
  if (sport && sports[sport]) {
    const copy = sports[sport];
    return { title: copy.title, description: copy.description, path: pathname, index: true };
  }
  if (
    pathname.startsWith("/features/") ||
    pathname.startsWith("/sports/") ||
    pathname.startsWith("/alternatives/")
  ) {
    return {
      title: "Page not found | 1stInning",
      description: "That 1stInning page is not available.",
      path: pathname,
      index: false,
    };
  }
  const titles: Record<string, string> = {
    "/sign-in": "Sign in | 1stInning",
    "/sign-up": "Create a free team | 1stInning",
    "/magic-link": "Email a sign-in link | 1stInning",
    "/magic": "Finish signing in | 1stInning",
    "/verify": "Confirm your email | 1stInning",
    "/teams": "Your teams | 1stInning",
    "/teams/new": "Create a team | 1stInning",
    "/notifications": "Notices | 1stInning",
    "/admin": "Site admin | 1stInning",
  };
  return {
    title: titles[pathname] ?? "1stInning",
    description: homeMeta.description,
    path: pathname,
    index: false,
  };
}

function schemaFor(meta: PageMeta, origin: string) {
  const url = `${origin}${meta.path === "/" ? "/" : meta.path}`;
  const graph: Record<string, unknown>[] = [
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
      featureList: [
        "Unlimited roster",
        "Schedule and RSVP",
        "Attendance",
        "Team notices",
        "Calendar export",
      ],
    },
    {
      "@type": "WebPage",
      name: meta.title,
      description: meta.description,
      url,
    },
  ];

  if (meta.path !== "/") {
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "1stInning", item: `${origin}/` },
        { "@type": "ListItem", position: 2, name: meta.title.replace(" | 1stInning", ""), item: url },
      ],
    });
  }

  if (meta.path === "/faq") {
    graph.push({
      "@type": "FAQPage",
      mainEntity: faqs.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      })),
    });
  }

  if (meta.path === "/blog") {
    graph.push({
      "@type": "Blog",
      name: blogMeta.heading,
      description: blogMeta.description,
      url,
      blogPost: blogPosts.map((post) => ({
        "@type": "BlogPosting",
        headline: post.heading,
        description: post.description,
        datePublished: post.date,
        dateModified: post.updated ?? post.date,
        author: { "@type": "Organization", name: post.author },
        url: `${origin}/blog/${post.slug}`,
      })),
    });
  }

  const postSlug = meta.path.match(/^\/blog\/([^/]+)$/)?.[1];
  const post = postSlug ? blogPostBySlug(postSlug) : undefined;
  if (post) {
    graph.push({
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
      mainEntityOfPage: url,
      url,
    });
  }

  if (meta.path === "/walkthrough") {
    graph.push({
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
    });
  }

  return { "@context": "https://schema.org", "@graph": graph };
}

export function usePageMeta(meta: PageMeta) {
  useEffect(() => {
    const origin = window.location.origin || DEFAULT_SITE_ORIGIN;
    const canonical = `${origin}${meta.path === "/" ? "/" : meta.path}`;
    const image = `${origin}/brand/hero.webp`;
    document.title = meta.title;
    upsertMeta('meta[name="description"]', { name: "description" }, meta.description);
    upsertMeta('meta[name="robots"]', { name: "robots" }, meta.index ? "index, follow" : "noindex, nofollow");
    upsertCanonical(canonical);
    upsertMeta('meta[property="og:title"]', { property: "og:title" }, meta.title);
    upsertMeta('meta[property="og:description"]', { property: "og:description" }, meta.description);
    upsertMeta('meta[property="og:url"]', { property: "og:url" }, canonical);
    upsertMeta('meta[property="og:type"]', { property: "og:type" }, "website");
    upsertMeta('meta[property="og:image"]', { property: "og:image" }, image);
    upsertMeta('meta[property="og:image:alt"]', { property: "og:image:alt" }, "A coach talking with young players on a grass pitch");
    upsertMeta('meta[name="twitter:card"]', { name: "twitter:card" }, "summary_large_image");
    upsertMeta('meta[name="twitter:title"]', { name: "twitter:title" }, meta.title);
    upsertMeta('meta[name="twitter:description"]', { name: "twitter:description" }, meta.description);
    upsertMeta('meta[name="twitter:image"]', { name: "twitter:image" }, image);
    upsertJsonLd("page-schema", meta.index ? schemaFor(meta, origin) : { "@context": "https://schema.org", "@type": "WebPage", name: meta.title });
  }, [meta]);
}
