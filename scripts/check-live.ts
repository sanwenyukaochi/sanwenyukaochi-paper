import { XMLParser } from "fast-xml-parser";
import { siteOrigin } from "../src/lib/environment.ts";
import { indexedMarkdownPaths } from "./articles.ts";

export async function checkLive(site: string, request = fetch) {
  const origin = siteOrigin(site);
  async function get(path: string, status = 200) {
    const result = await request(origin + path, {
      signal: AbortSignal.timeout(15000),
      redirect: "manual",
    });
    if (result.status !== status)
      throw Error(path + " returned " + result.status + " instead of " + status);
    return result.text();
  }

  for (const path of ["/", "/blog/", "/about/"]) {
    const html = await get(path);
    if (
      !html.includes('rel="canonical" href="' + origin + path + '"') ||
      /name="robots" content="noindex/.test(html)
    )
      throw Error("Unexpected canonical or indexing policy at " + path);
  }
  const parser = new XMLParser();
  if (parser.parse(await get("/rss.xml")).rss?.channel?.link !== origin + "/")
    throw Error("Unexpected RSS channel");
  const index = await get("/sitemap-index.xml");
  if (!index.includes("<loc>" + origin + "/sitemap-") || (await get("/sitemap.xml")) !== index)
    throw Error("Sitemap alias or origin mismatch");
  const paths = indexedMarkdownPaths(await get("/llms.txt"), origin);
  const alias = await request(origin + "/about-me/", {
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
  });
  const target = alias.headers.get("location");
  const valid =
    alias.status === 200
      ? (await alias.text()).includes("url=/about/")
      : [301, 302, 307, 308].includes(alias.status) &&
        target &&
        new URL(target, origin).href === origin + "/about/";
  if (!valid) throw Error("Unexpected redirect from /about-me/");
  await get("/__health_missing_page__/", 404);
  return paths.size;
}

if (import.meta.main) {
  const site = process.argv[2];
  if (!site) throw Error("Usage: npm run check:live -- https://example.org");
  console.log(
    "Verified site, redirects, sitemap, feed, 404 and index entries:",
    await checkLive(site),
  );
}
