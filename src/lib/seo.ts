import { useEffect } from "react";
import { alternatives, homeMeta, sports } from "../../shared/marketing";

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

export function metaForPath(pathname: string): PageMeta {
  if (pathname === "/") {
    return { ...homeMeta, path: "/", index: true };
  }
  const alternative = pathname.match(/^\/alternatives\/([^/]+)$/)?.[1];
  if (alternative && alternatives[alternative]) {
    const copy = alternatives[alternative];
    return { title: copy.title, description: copy.description, path: pathname, index: true };
  }
  const sport = pathname.match(/^\/sports\/([^/]+)$/)?.[1];
  if (sport && sports[sport]) {
    const copy = sports[sport];
    return { title: copy.title, description: copy.description, path: pathname, index: true };
  }
  if (pathname.startsWith("/alternatives/") || pathname.startsWith("/sports/")) {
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

export function usePageMeta(meta: PageMeta) {
  useEffect(() => {
    const canonical = `${window.location.origin}${meta.path === "/" ? "/" : meta.path}`;
    document.title = meta.title;
    upsertMeta('meta[name="description"]', { name: "description" }, meta.description);
    upsertMeta('meta[name="robots"]', { name: "robots" }, meta.index ? "index, follow" : "noindex, nofollow");
    upsertCanonical(canonical);
    upsertMeta('meta[property="og:title"]', { property: "og:title" }, meta.title);
    upsertMeta('meta[property="og:description"]', { property: "og:description" }, meta.description);
    upsertMeta('meta[property="og:url"]', { property: "og:url" }, canonical);
    upsertMeta('meta[property="og:type"]', { property: "og:type" }, "website");
    upsertMeta('meta[name="twitter:card"]', { name: "twitter:card" }, "summary");
    upsertMeta('meta[name="twitter:title"]', { name: "twitter:title" }, meta.title);
    upsertMeta('meta[name="twitter:description"]', { name: "twitter:description" }, meta.description);
  }, [meta.description, meta.index, meta.path, meta.title]);
}
