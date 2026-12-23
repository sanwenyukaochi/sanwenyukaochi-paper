import rss from "@astrojs/rss";
import { SITE } from "../config";
import type { Entry } from "./content";
import { entryPath, markdownPath } from "./paths";
import { summary } from "./summary";
export function feed(items: Entry[], site: URL, section?: string) {
  const lastBuild = items[0]?.data.date;
  return rss({
    title: section ? section + " on " + SITE.title : SITE.title,
    description: section ? "Recent content in " + section + " on " + SITE.title : SITE.description,
    site,
    xmlns: { atom: "http://www.w3.org/2005/Atom" },
    customData: [
      `<atom:link href="${new URL("rss.xml", site)}" rel="self" type="application/rss+xml"/>`,
      lastBuild && `<lastBuildDate>${lastBuild.toUTCString()}</lastBuildDate>`,
    ].join(""),
    items: items.slice(0, SITE.feedLimit).map((entry) => ({
      title: entry.data.title,
      description: summary(entry) || entry.data.title,
      pubDate: entry.data.date,
      link: entryPath(entry),
    })),
  });
}
export function markdown(entry: Entry, site: URL) {
  const { title, author, description, date, updated, tags, canonical } = entry.data;
  const publishedDay = date?.toISOString().slice(0, 10);
  const updatedDay = updated?.toISOString().slice(0, 10);
  const fields = [
    "Author: [" + author + "](" + site.href + ")",
    publishedDay && "Published: " + publishedDay,
    updatedDay && updatedDay !== publishedDay && "Updated: " + updatedDay,
    tags.length ? "Topics: " + tags.join(", ") : null,
    "Canonical: " + new URL(canonical ?? entryPath(entry), site).href,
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
export function plain(text: string, type = "text/plain") {
  return new Response(text, { headers: { "Content-Type": type + "; charset=utf-8" } });
}
