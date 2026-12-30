const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function csrfRejected(request: Request): boolean {
  if (SAFE_METHODS.has(request.method.toUpperCase())) {
    return false;
  }
  const site = request.headers.get("Sec-Fetch-Site");
  if (!site) {
    return false;
  }
  return site !== "same-origin" && site !== "none";
}
