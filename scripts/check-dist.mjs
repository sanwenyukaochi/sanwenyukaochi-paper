import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { parse } from "parse5";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { articles, indexedMarkdownPaths } from "./articles.mjs";
import { markdownPath, outputPath } from "../src/lib/paths.ts";

const files = new Set(
  readdirSync("dist", { recursive: true, withFileTypes: true })
    .filter((file) => file.isFile())
    .map((file) => relative("dist", join(file.parentPath, file.name)).replaceAll("\\", "/")),
);
const read = (name) => readFileSync("dist/" + name, "utf8");
const errors = [];
const rss = read("rss.xml");
const parser = new XMLParser({ isArray: (name) => name === "item" });
const { channel } = parser.parse(rss).rss;
const origin = new URL(channel.link).origin;
const blog = parser.parse(read("blog/rss.xml")).rss.channel;
const feed = new Set(
  [...(channel.item ?? []), ...(blog.item ?? [])].map(({ link }) =>
    decodeURI(new URL(link).pathname),
  ),
);
const sitemap = new Set();
const ids = new Map();
const links = [];
function addLocalLink(file, url) {
  if (!url) return;
  const target = new URL(url, origin + "/" + file);
  if (target.origin === origin) links.push({ file, target });
}
function inspect(node, file) {
  const attrs = Object.fromEntries((node.attrs ?? []).map(({ name, value }) => [name, value]));
  if (attrs.id) ids.get(file).add(attrs.id);
  for (const url of [
    attrs.href,
    attrs.src,
    attrs.poster,
    attrs.property === "og:image" && attrs.content,
  ]) {
    addLocalLink(file, url);
  }
  for (const child of node.childNodes ?? []) inspect(child, file);
}
for (const file of files) {
  if (/(^|\/)(draft|raw-images|generated)\//.test(file)) errors.push("Private resource: " + file);
  if (file.endsWith(".html")) {
    ids.set(file, new Set());
    inspect(parse(read(file)), file);
  }
  if (file.endsWith(".webmanifest")) {
    const manifest = JSON.parse(read(file));
    addLocalLink(file, manifest.start_url);
    for (const icon of manifest.icons ?? []) addLocalLink(file, icon.src);
  }
  if (file.endsWith(".xml")) {
    const xml = file === "rss.xml" ? rss : read(file);
    if (XMLValidator.validate(xml) !== true) errors.push("Malformed XML: " + file);
    for (const [, value] of xml.matchAll(/<(?:link|loc)>(https?:[^<]+)<\//g)) {
      const target = new URL(value);
      if (target.origin !== origin) errors.push("Unexpected origin: " + value);
      if (/^sitemap-\d+\.xml$/.test(file)) sitemap.add(decodeURI(target.pathname));
      links.push({ file, target });
    }
  }
}
for (const { file, target } of links) {
  const dest = outputPath(target.pathname);
  if (!files.has(dest)) errors.push(file + " → " + dest);
  if (target.hash && ids.has(dest) && !ids.get(dest).has(decodeURIComponent(target.hash.slice(1))))
    errors.push(file + " → " + dest + target.hash);
}
const index = indexedMarkdownPaths(read("llms.txt"));
const canonicals = new Set();
for (const [, url] of read("llms-full.txt").matchAll(/ \| Canonical: (https?:\/\/\S+)\r?$/gm))
  canonicals.add(url);
const posts = articles();
if (posts.some((p) => p.published) && (!blog.item?.length || !channel.item?.length))
  errors.push("Missing RSS items");
for (const { url, title, published, canonical } of posts) {
  const md = markdownPath(url);
  const expected = [
    files.has(outputPath(url)),
    files.has(outputPath(md)),
    index.has(md),
    canonicals.has(new URL(canonical ?? url, origin).href),
    sitemap.has(url),
  ];
  if (expected.some((result) => result !== published) || (!published && feed.has(url)))
    errors.push("Publication mismatch: " + title);
}
if (errors.length) throw Error([...new Set(errors)].join("\n"));
console.log(
  ids.size +
    " HTML pages, " +
    links.length +
    " local references, " +
    posts.length +
    " post publication checks passed.",
);
