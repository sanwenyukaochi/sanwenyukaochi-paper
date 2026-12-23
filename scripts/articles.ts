import { globSync, readFileSync } from "node:fs";
import { parse, stringify } from "yaml";
import { schemas, type SourceEntry } from "../src/lib/schema.ts";
import { isPublished } from "../src/lib/publication.ts";
import { byPublication } from "../src/lib/listings.ts";

export function readMarkdown(file: string) {
  const source = readFileSync(file, "utf8");
  const fields = source.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!fields) throw Error("Missing frontmatter in " + file);
  const body = source.slice(fields[0].length).replace(/^\r?\n/, "");
  const data: unknown = parse(fields[1]);
  return { data, body };
}

export function serializeMarkdown(data: unknown, body = "") {
  return "---\n" + stringify(data) + "---\n\n" + body;
}

// Scope the glob at its source, so a private draft is never opened by a production command.
export function publishedEntries(now: Date) {
  const entries: SourceEntry[] = [];
  for (const collection of ["blog", "pages", "trainings"] as const) {
    const base = "src/content/" + collection;
    const pattern = collection === "blog" ? "release/**/*.md" : "**/*.md";
    for (const path of globSync(pattern, { cwd: base })) {
      const file = base + "/" + path;
      const id = path.slice(0, -3).replaceAll("\\", "/");
      try {
        const { data, body } = readMarkdown(file);
        // Keep each discriminator paired with the schema that parsed the data.
        const entry = {
          id,
          collection,
          body,
          data: schemas[collection].parse(data),
        } as SourceEntry;
        if (isPublished(entry, now)) entries.push(entry);
      } catch (cause) {
        throw Error("Invalid article " + file, { cause });
      }
    }
  }
  return entries.sort(byPublication);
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
