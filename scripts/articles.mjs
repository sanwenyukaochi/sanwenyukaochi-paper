import { readdirSync, readFileSync } from "node:fs";
import { parse, stringify } from "yaml";
import { utcDate, isPublished } from "../src/lib/publication.ts";
import { entryPath } from "../src/lib/paths.ts";

export function readMarkdown(file) {
  const source = readFileSync(file, "utf8");
  const fields = source.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!fields) throw Error("Missing frontmatter in " + file);
  const body = source.slice(fields[0].length).replace(/^\r?\n/, "");
  return { data: parse(fields[1]), body };
}

export function serializeMarkdown(data, body = "") {
  return "---\n" + stringify(data) + "---\n\n" + body;
}

// Use the same decoded paths for local validation and scheduled deployment.
export function indexedMarkdownPaths(index) {
  if (!/^## All articles\r?$/m.test(index)) throw Error("Unexpected llms.txt index");
  const paths = new Set();
  for (const [, href] of index.matchAll(/^- .*\((https?:\/\/[^\s]+\.md)\)\r?$/gm)) {
    paths.add(decodeURI(new URL(href).pathname));
  }
  return paths;
}

// Inspect source files independently of Astro's generated output.
export function articles(now = new Date()) {
  const base = "src/content/blog/";
  return readdirSync(base, { recursive: true })
    .filter((name) => name.endsWith(".md"))
    .map((name) => {
      const { data } = readMarkdown(base + name);
      data.date = utcDate(String(data.date));
      const id = name.slice(0, -3).replaceAll("\\", "/");
      const entry = { collection: "blog", id, data };
      return {
        url: entryPath(entry),
        published: isPublished(entry, now),
        title: data.title,
        canonical: data.canonical,
      };
    });
}
