import rss from "@astrojs/rss";
import { SITE } from "../config/site.ts";
import type { Entry } from "./content.ts";
import { entryPath } from "../lib/routing/paths.ts";
import { summary } from "../lib/content/metadata.ts";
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
