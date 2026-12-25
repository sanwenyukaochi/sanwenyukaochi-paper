import { hash } from "node:crypto";
import { firstPageAlias, listingPaths } from "../../src/lib/routing/pagination.ts";
import { contentIndex, sections } from "../../src/lib/content/listings.ts";
import { pageResources } from "../../src/lib/content/metadata.ts";
import { markdownBody } from "../../src/lib/output/markdown.ts";
import { assertUnique, entryPath, markdownPath, redirects } from "../../src/lib/routing/paths.ts";
import { SITE } from "../../src/config/site.ts";
import type { SourceEntry } from "../../src/lib/content/schema.ts";

// Only public identities, never bodies or unpublished data. The verifier reads the built files.
export function publicationPlan(entries: SourceEntry[], origin: string, cutoff: Date) {
  const details = entries.map((entry) => {
    const path = entryPath(entry);
    return {
      path,
      collection: entry.collection,
      markdown: markdownPath(path),
      canonical: new URL(entry.data.canonical ?? path, origin).href,
      title: entry.data.title,
      bodyHash: bodyHash(markdownBody(entry)),
      resourceLinks: pageResources(entry)?.items.map((item) => item.url),
    };
  });
  const pages = ["/", "/categories/", "/tags/", ...details.map((item) => item.path)];
  const aliases: Record<string, string> = { ...redirects };
  const feedPaths = (items: SourceEntry[]) => items.slice(0, SITE.feedLimit).map(entryPath);
  const feeds: Record<string, string[]> = { "/": feedPaths(entries) };
  for (const { url, items } of sections(contentIndex(entries))) {
    pages.push(...listingPaths(url, items.length));
    aliases[firstPageAlias(url)] = url;
    feeds[url] = feedPaths(items);
  }
  assertUnique(["/404/", ...pages, ...Object.keys(aliases)]);
  for (const [from, to] of Object.entries(aliases))
    if (!pages.includes(to)) throw Error("Invalid redirect target: " + from + " → " + to);
  return { cutoff: cutoff.toISOString(), origin, details, pages, aliases, feeds };
}

export function bodyHash(body: string) {
  return hash("sha256", body.replaceAll("\r\n", "\n").trim());
}

export type PublicationPlan = ReturnType<typeof publicationPlan> & {
  production: boolean;
  images: string[];
};
