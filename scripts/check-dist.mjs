import { readdirSync, readFileSync } from "node:fs";
import { parse } from "parse5";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { articles, indexedMarkdownPaths } from "./articles.mjs";
import { markdownPath } from "../src/lib/paths.ts";

const files = new Set(readdirSync("dist", { recursive: true }));
const read = (name) => readFileSync("dist/" + name, "utf8");
const errors = [];
const rss = read("rss.xml");
const origin = new URL(new XMLParser().parse(rss).rss.channel.link).origin;
const sitemap = new Set();
const ids = new Map();
const links = [];
function inspect(node, file) {
  const attrs = Object.fromEntries((node.attrs ?? []).map(({ name, value }) => [name, value]));
  if (attrs.id) ids.get(file).add(attrs.id);
  for (const url of [
    attrs.href,
    attrs.src,
    attrs.poster,
    attrs.property === "og:image" && attrs.content,
  ]) {
    if (!url) continue;
    const target = new URL(url, origin + "/" + file);
    if (target.origin === origin) links.push({ file, target });
  }
  for (const child of node.childNodes ?? []) inspect(child, file);
}
for (const file of files) {
  if (/(^|\/)(draft|raw-images|generated)\//.test(file)) errors.push("Private resource: " + file);
  if (file.endsWith(".html")) {
    ids.set(file, new Set());
    inspect(parse(read(file)), file);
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
  const path = decodeURIComponent(target.pathname.slice(1));
  const dest = target.pathname.endsWith("/") ? path + "index.html" : path;
  if (!files.has(dest) || files.has(dest + "/index.html")) errors.push(file + " → " + dest);
  if (target.hash && ids.has(dest) && !ids.get(dest).has(decodeURIComponent(target.hash.slice(1))))
    errors.push(file + " → " + dest + target.hash);
}
const index = indexedMarkdownPaths(read("llms.txt"));
const corpus = read("llms-full.txt");
const posts = articles();
if (posts.some((p) => p.published) && !rss.includes("<item>")) errors.push("Missing RSS items");
for (const { url, title, published } of posts) {
  const md = markdownPath(url);
  const encoded = encodeURI(url);
  const expected = [
    files.has(url.slice(1) + "index.html"),
    files.has(md.slice(1)),
    index.has(md),
    corpus.includes("Canonical: " + origin + encoded + "\n"),
    sitemap.has(url),
  ];
  if (
    expected.some((result) => result !== published) ||
    (!published && rss.includes(encoded + "</link>"))
  )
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
