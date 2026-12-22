import { getCollection, type CollectionEntry } from "astro:content";
import { isPublished } from "./publication";
import { taxonomies, taxonomyPath, termSlug, pagePath, type Taxonomy } from "./paths";
import { SITE } from "../config";
export type Post = CollectionEntry<"blog">;
export type Entry = Post | CollectionEntry<"pages"> | CollectionEntry<"trainings">;
export function language(entry: Entry) {
  return (
    entry.data.lang ??
    (/\p{Script=Han}/u.test(entry.data.title + (entry.body ?? "")) ? "zh-CN" : "en")
  );
}
export async function loadContent() {
  const [posts, pages, trainings] = await Promise.all([
    getCollection("blog"),
    getCollection("pages"),
    getCollection("trainings"),
  ]);
  const all: Entry[] = [...posts, ...pages, ...trainings];
  const now = new Date();
  all.sort(
    (a, b) =>
      (b.data.date?.valueOf() ?? 0) - (a.data.date?.valueOf() ?? 0) ||
      a.id.localeCompare(b.id, "en"),
  );
  const published = all.filter((entry) => isPublished(entry, now));
  return { published, details: import.meta.env.DEV ? all : published };
}
function terms(entries: Entry[], field: Taxonomy) {
  const map = new Map<string, { name: string; url: string; items: Entry[] }>();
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
export function contentIndex(published: Entry[]) {
  return {
    posts: published.filter((entry): entry is Post => entry.collection === "blog"),
    pages: published.filter((entry) => entry.collection === "pages"),
    trainings: published.filter((entry) => entry.collection === "trainings"),
    categories: terms(published, "categories"),
    tags: terms(published, "tags"),
  };
}
export type ContentIndex = ReturnType<typeof contentIndex>;
export function relatedPosts(post: Post, all: Post[]) {
  const categories = new Set(post.data.categories.map(termSlug));
  return all
    .filter((other) => other.id !== post.id)
    .map((other) => ({
      other,
      score:
        other.data.categories.filter((c) => categories.has(termSlug(c))).length * 100 +
        (other.data.date.getUTCFullYear() === post.data.date.getUTCFullYear() ? 10 : 0),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((item) => item.other);
}
export function sections(index: ContentIndex) {
  return [
    { url: "/blog/", name: "Blogs", items: index.posts },
    { url: "/pages/", name: "Pages", items: index.pages },
    { url: "/trainings/", name: "Trainings", items: index.trainings },
    ...taxonomies.flatMap((field) => index[field].map((term) => ({ ...term, field }))),
  ].filter((section) => section.url === "/blog/" || section.items.length);
}
export function listings(index: ContentIndex) {
  return sections(index).flatMap((list) => {
    const total = Math.max(1, Math.ceil(list.items.length / SITE.postsPerPage));
    return Array.from({ length: total }, (_, index) => ({
      title: list.name,
      eyebrow: "field" in list ? "Tagged" : "Browse",
      base: list.url,
      path: pagePath(list.url, index + 1),
      page: index + 1,
      total,
      items: list.items.slice(index * SITE.postsPerPage, (index + 1) * SITE.postsPerPage),
    }));
  });
}
