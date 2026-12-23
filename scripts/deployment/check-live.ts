import { XMLParser } from "fast-xml-parser";
import { siteOrigin } from "../../src/config/environment.ts";
import { indexedMarkdownPaths } from "../../src/lib/output/llms.ts";
import { inspectHtml } from "../validation/html.ts";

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
    const url = origin + path;
    const { canonicals, noindex, refresh } = inspectHtml(await get(path), url);
    if (canonicals.length !== 1 || canonicals[0] !== url || noindex || refresh.length)
      throw Error("Unexpected canonical or indexing policy at " + path);
  }
  const parser = new XMLParser();
  if (parser.parse(await get("/rss.xml")).rss?.channel?.link !== origin + "/")
    throw Error("Unexpected RSS channel");
  const index = await get("/sitemap-index.xml");
  if (!index.includes("<loc>" + origin + "/sitemap-") || (await get("/sitemap.xml")) !== index)
    throw Error("Sitemap alias or origin mismatch");
  const paths = indexedMarkdownPaths(await get("/llms.txt"), origin);
  const aliasUrl = origin + "/about-me/";
  const alias = await request(aliasUrl, {
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
  });
  const location = alias.headers.get("location");
  let target;
  if (alias.status === 200) {
    const { refresh } = inspectHtml(await alias.text(), aliasUrl);
    if (refresh.length === 1) target = refresh[0];
  } else if ([301, 302, 307, 308].includes(alias.status) && location) {
    target = new URL(location, aliasUrl).href;
  }
  if (target !== origin + "/about/") throw Error("Unexpected redirect from /about-me/");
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
