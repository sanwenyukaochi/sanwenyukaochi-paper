import { taxonomies, taxonomyPath, pagePath, type Taxonomy } from "./paths.ts";
import { SITE } from "../config.ts";
import type { SourceEntry } from "./schema.ts";

export function byPublication(a: SourceEntry, b: SourceEntry) {
  return (
    (b.data.date?.valueOf() ?? 0) - (a.data.date?.valueOf() ?? 0) ||
    a.id.localeCompare(b.id, "en") ||
    a.collection.localeCompare(b.collection, "en")
  );
}
function terms<T extends SourceEntry>(entries: T[], field: Taxonomy) {
  const map = new Map<string, { name: string; url: string; items: T[] }>();
  for (const entry of entries) {
    for (const name of entry.data[field]) {
      const url = taxonomyPath(field, name);
      const term = map.get(url) ?? { name, url, items: [] };
      if (term.name.toLowerCase() !== name.toLowerCase())
        throw Error("Ambiguous taxonomy slug: " + url);
      term.items.push(entry);
      map.set(url, term);
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "en"));
}
export function contentIndex<T extends SourceEntry>(published: T[]) {
  return {
    posts: published.filter(
      (entry): entry is Extract<T, { collection: "blog" }> => entry.collection === "blog",
    ),
    pages: published.filter((entry) => entry.collection === "pages"),
    trainings: published.filter((entry) => entry.collection === "trainings"),
    categories: terms(published, "categories"),
    tags: terms(published, "tags"),
  };
}
export type ContentIndex<T extends SourceEntry> = ReturnType<typeof contentIndex<T>>;

export function sections<T extends SourceEntry>(index: ContentIndex<T>) {
  return [
    { url: "/blog/", name: "Blogs", items: index.posts },
    { url: "/pages/", name: "Pages", items: index.pages },
    { url: "/trainings/", name: "Trainings", items: index.trainings },
    ...taxonomies.flatMap((field) => index[field].map((term) => ({ ...term, field }))),
  ].filter((section) => section.url === "/blog/" || section.items.length);
}

export function listingPaths(base: string, count: number) {
  const total = Math.max(1, Math.ceil(count / SITE.postsPerPage));
  return Array.from({ length: total }, (_, i) => pagePath(base, i + 1));
}

export function listings<T extends SourceEntry>(index: ContentIndex<T>) {
  return sections(index).flatMap((list) => {
    const paths = listingPaths(list.url, list.items.length);
    return paths.map((path, index) => ({
      title: list.name,
      eyebrow: "field" in list ? "Tagged" : "Browse",
      base: list.url,
      path,
      page: index + 1,
      total: paths.length,
      items: list.items.slice(index * SITE.postsPerPage, (index + 1) * SITE.postsPerPage),
    }));
  });
}
