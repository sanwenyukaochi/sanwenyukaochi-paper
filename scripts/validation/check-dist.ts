import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { XMLParser } from "fast-xml-parser";
import { SyntaxValidator } from "fast-xml-validator";
import { indexedMarkdownPaths } from "../../src/lib/output/llms.ts";
import { outputPath } from "../../src/lib/routing/paths.ts";
import { checkLinks } from "./check-links.ts";
import { bodyHash, type PublicationPlan } from "../build/publication-plan.ts";

const plan: PublicationPlan = JSON.parse(readFileSync(".astro/publication.json", "utf8"));
const { origin, pages, aliases, details, feeds } = plan;
const files = new Set(
  readdirSync("dist", { recursive: true, withFileTypes: true })
    .filter((file) => file.isFile())
    .map((file) => relative("dist", join(file.parentPath, file.name)).replaceAll("\\", "/")),
);
const read = (name: string) => readFileSync("dist/" + name, "utf8");
const matching = (pattern: RegExp) => [...files].filter((file) => pattern.test(file));
function compare(label: string, actual: string[], expected: string[], ordered = false) {
  const a = ordered ? actual : actual.toSorted();
  const b = ordered ? expected : expected.toSorted();
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] !== b[i])
      throw Error(
        label +
          " mismatch at " +
          (i + 1) +
          ": expected " +
          (b[i] ?? "end") +
          ", got " +
          (a[i] ?? "end"),
      );
  }
}
const html = matching(/\.html$/);
compare("HTML", html, ["404.html", ...[...pages, ...Object.keys(aliases)].map(outputPath)]);
compare("Images", matching(/^(?:preview-)?images\//), plan.images);
compare(
  "Markdown",
  matching(/\.md$/),
  details.map((item) => outputPath(item.markdown)),
);
const robots = read("robots.txt");
if (
  plan.production
    ? !robots.includes("Sitemap: " + origin + "/sitemap-index.xml") ||
      !/^Allow: \/$/m.test(robots) ||
      /^Disallow: \/$/m.test(robots)
    : !/^Disallow: \/$/m.test(robots)
)
  throw Error("Unexpected robots.txt policy");
const references = checkLinks(plan, files, read);

const parser = new XMLParser({
  ignoreAttributes: false,
  isArray: (name) => ["item", "sitemap", "url"].includes(name),
});
function xml(file: string) {
  const source = read(file);
  if (SyntaxValidator.validate(source) !== true) throw Error("Malformed XML: " + file);
  return parser.parse(source);
}
function pathOf(href: string) {
  const url = new URL(href);
  if (url.origin !== origin || url.username || url.password || url.search || url.hash)
    throw Error("Unexpected publication URL: " + href);
  return decodeURI(url.pathname);
}
const locations = (entries: { loc: string }[]) => entries.map((item) => pathOf(item.loc));
const maps = locations(xml("sitemap-index.xml").sitemapindex.sitemap).map(outputPath);
if (!maps.length || maps.some((name) => !/^sitemap-\d+\.xml$/.test(name)))
  throw Error("Invalid sitemap index");
compare(
  "Sitemap",
  maps.flatMap((file) => locations(xml(file).urlset.url)),
  pages,
);
const rssFiles = Object.keys(feeds).map((section) => outputPath(section + "rss.xml"));
compare("XML", matching(/\.xml$/), ["sitemap-index.xml", ...maps, ...rssFiles]);
for (const [section, expected] of Object.entries(feeds)) {
  const file = outputPath(section + "rss.xml");
  const channel = xml(file).rss.channel;
  const self = channel["atom:link"];
  if (
    pathOf(channel.link) !== section ||
    self["@_rel"] !== "self" ||
    pathOf(self["@_href"]) !== section + "rss.xml"
  )
    throw Error("Unexpected channel: " + file);
  const items: { link: string }[] = channel.item ?? [];
  compare(
    file,
    items.map((item) => pathOf(item.link)),
    expected,
    true,
  );
}

const indexText = read("llms.txt");
const index = indexedMarkdownPaths(indexText, origin);
compare(
  "llms.txt",
  [...index],
  details.map((item) => item.markdown),
  true,
);
const corpus = details.map(({ markdown, title, canonical, bodyHash: expectedHash }) => {
  if (!indexText.includes("- [" + title + "](" + new URL(markdown, origin).href + ")"))
    throw Error("Missing index entry: " + markdown);
  const text = read(outputPath(markdown));
  const metadata = /^Author: .* \| Canonical: (\S+)\r?$/m.exec(text);
  if (!text.startsWith("# " + title + "\n") || !metadata || metadata[1] !== canonical)
    throw Error("Unexpected Markdown identity: " + markdown);
  if (bodyHash(text.slice(metadata.index + metadata[0].length)) !== expectedHash)
    throw Error("Unexpected Markdown body: " + markdown);
  return text;
});
if (read("llms-full.txt") !== corpus.join("\n"))
  throw Error("llms-full.txt differs from the published Markdown");
console.log(
  html.length +
    " HTML pages, " +
    references +
    " local HTML and manifest references, " +
    rssFiles.length +
    " feeds and " +
    details.length +
    " entries verified at " +
    plan.cutoff,
);
