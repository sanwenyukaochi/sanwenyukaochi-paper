import rss from "@astrojs/rss";
import { SITE } from "../config";
import type { Entry } from "./content";
import { entryPath, markdownPath } from "./paths";
export function feed(items: Entry[], site: URL, title: string = SITE.title) {
  return rss({
    title,
    description: SITE.description,
    site,
    items: items.slice(0, 50).map((entry) => ({
      title: entry.data.title,
      description: entry.data.description ?? entry.data.title,
      pubDate: entry.data.date,
      link: entryPath(entry),
    })),
  });
}
export function markdown(entry: Entry, site: URL) {
  const { title, author, description, date, updated, tags } = entry.data;
  const fields = [
    "Author: [" + author + "](" + site.href + ")",
    date && "Published: " + date.toISOString().slice(0, 10),
    updated && "Updated: " + updated.toISOString().slice(0, 10),
    tags.length ? "Topics: " + tags.join(", ") : null,
    "Canonical: " + new URL(entryPath(entry), site).href,
  ];
  return (
    [
      "# " + title,
      description && "> " + description,
      fields.filter(Boolean).join(" | "),
      entry.body,
    ]
      .filter(Boolean)
      .join("\n\n") + "\n"
  );
}
export function indexText(items: Entry[], site: URL) {
  const lines = [
    "# Blog of " + SITE.title,
    "> " + SITE.description,
    "[Full corpus](" + new URL("llms-full.txt", site) + ")",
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
export function plain(text: string, type = "text/plain") {
  return new Response(text, { headers: { "Content-Type": type + "; charset=utf-8" } });
}
