import { getCollection, type CollectionEntry } from "astro:content";
import { isPublished } from "./publication";
import { entryPath, assertUnique, termSlug, pagePath } from "./paths";
import { SITE } from "../config";
export type Post = CollectionEntry<"blog">;
export type Entry = Post | CollectionEntry<"pages"> | CollectionEntry<"trainings">;
export type Taxonomy = "tags" | "categories";
export const taxonomies = ["categories", "tags"] as const;
export function language(entry: Entry) {
  return (
    entry.data.lang ??
    (/\p{Script=Han}/u.test(entry.data.title + (entry.body ?? "")) ? "zh-CN" : "en")
  );
}
export async function entries(preview = false) {
  const [posts, pages, trainings] = await Promise.all([
    getCollection("blog"),
    getCollection("pages"),
    getCollection("trainings"),
  ]);
  const all: Entry[] = [...posts, ...pages, ...trainings];
  const now = new Date();
  return all
    .filter((entry) => preview || isPublished(entry, now))
    .sort(
      (a, b) =>
        (b.data.date?.valueOf() ?? 0) - (a.data.date?.valueOf() ?? 0) ||
        a.id.localeCompare(b.id, "en"),
    );
}
export function blogPosts(all: Entry[]) {
  return all.filter((entry): entry is Post => entry.collection === "blog");
}
export function terms(entries: Entry[], field: Taxonomy) {
  const map = new Map<string, { name: string; url: string; items: Entry[] }>();
  for (const entry of entries) {
    for (const name of new Set(entry.data[field])) {
      const slug = termSlug(name);
      const term = map.get(slug) ?? { name, url: "/" + field + "/" + slug + "/", items: [] };
      if (term.name.toLowerCase() !== name.toLowerCase())
        throw Error("Ambiguous taxonomy slug: " + slug);
      if (!term.items.includes(entry)) term.items.push(entry);
      map.set(slug, term);
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "en"));
}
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
export function sections(all: Entry[]) {
  return [
    { url: "/blog/", name: "Blogs", items: blogPosts(all) },
    ...taxonomies.flatMap((field) => terms(all, field)),
  ];
}
export function listings(all: Entry[]) {
  return sections(all).flatMap((list) => {
    const total = Math.max(1, Math.ceil(list.items.length / SITE.postsPerPage));
    return Array.from({ length: total }, (_, index) => ({
      title: list.name,
      base: list.url,
      path: pagePath(list.url, index + 1),
      page: index + 1,
      total,
      items: list.items.slice(index * SITE.postsPerPage, (index + 1) * SITE.postsPerPage),
    }));
  });
}
export function validateRoutes(all: Entry[], lists: ReturnType<typeof listings>) {
  assertUnique([
    "/",
    "/404/",
    "/videos/",
    ...taxonomies.map((t) => "/" + t + "/"),
    ...all.map(entryPath),
    ...lists.map((list) => list.path),
  ]);
}
