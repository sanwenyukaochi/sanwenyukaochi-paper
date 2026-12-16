import { readdirSync, readFileSync } from "node:fs";
import { parse } from "yaml";
import { utcDate, isPublished } from "../src/lib/publication.ts";
import { entryPath } from "../src/lib/paths.ts";

// Inspect source files independently of Astro's generated output.
export function articles(now = new Date()) {
  const base = "src/content/blog/";
  return readdirSync(base, { recursive: true })
    .filter((name) => name.endsWith(".md"))
    .map((name) => {
      const source = readFileSync(base + name, "utf8");
      const fields = source.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
      if (!fields) throw Error("Missing frontmatter in " + name);
      const data = parse(fields[1]);
      data.date = utcDate(String(data.date));
      const entry = { collection: "blog", id: name.slice(0, -3), data };
      return { url: entryPath(entry), published: isPublished(entry, now), title: data.title };
    });
}
