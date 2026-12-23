import { SITE } from "../../config/site.ts";
import type { SourceEntry } from "../content/schema.ts";
import { entryPath, markdownPath } from "../routing/paths.ts";

export function indexText(items: SourceEntry[], site: URL) {
  const lines = [
    "# Blog of " + SITE.title,
    "> " + SITE.description,
    "[About this site](" + new URL("about/", site) + ")",
    "## Programmatic access",
    "Use the [article index](" +
      new URL("llms.txt", site) +
      ") below or download the [full corpus](" +
      new URL("llms-full.txt", site) +
      ").",
    'For a single entry, replace the trailing slash with `.md` or follow the HTML `<link rel="alternate" type="text/markdown">`.',
    "## All articles",
  ];
  let year;
  for (const entry of items) {
    const key = entry.data.date?.getUTCFullYear() ?? "Pages";
    if (year !== key) {
      lines.push("### " + key);
      year = key;
    }
    lines.push(
      "- [" + entry.data.title + "](" + new URL(markdownPath(entryPath(entry)), site) + ")",
    );
  }
  return lines.join("\n\n") + "\n";
}

export function indexedMarkdownPaths(index: string, origin: string) {
  const parts = index.split(/^## All articles\r?$/m);
  if (parts.length !== 2) throw Error("Unexpected llms.txt index");
  const paths = new Set<string>();
  for (const line of parts[1].split(/\r?\n/)) {
    if (!line.trim() || /^### (?:\d{4}|Pages)$/.test(line)) continue;
    const match = line.match(/^- \[.+\]\((https?:\/\/[^\s]+\.md)\)$/);
    if (!match) throw Error("Invalid llms.txt item");
    const url = new URL(match[1]);
    const path = decodeURI(url.pathname);
    if (
      url.origin !== origin ||
      url.search ||
      url.hash ||
      url.username ||
      url.password ||
      paths.has(path)
    )
      throw Error("Unexpected or duplicate index URL: " + url.href);
    paths.add(path);
  }
  if (!paths.size) throw Error("Empty llms.txt index");
  return paths;
}
