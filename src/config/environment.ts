export function siteOrigin(value: string) {
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol) || url.href !== url.origin + "/")
    throw Error("Expected a site origin without credentials, path, query or fragment");
  return url.origin;
}

export function buildOrigin(env: Record<string, string | undefined>) {
  const configured = env.SITE_URL || env.URL;
  if ((env.NETLIFY || env.CONTEXT === "production") && !configured)
    throw Error("Missing SITE_URL or Netlify URL");
  return siteOrigin(configured || "http://localhost:4321/");
}
