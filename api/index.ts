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

export default {
  fetch(request: Request) {
    return handleHostedRequest(requestForApp(request));
  },
};
