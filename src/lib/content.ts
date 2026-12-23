import { getCollection, type CollectionEntry } from "astro:content";
import { isPublished } from "./publication";
import { termSlug } from "./paths";
import { byPublication, contentIndex } from "./listings";
export { contentIndex, sections, listings } from "./listings";
export type Post = CollectionEntry<"blog">;
export type Entry = Post | CollectionEntry<"pages"> | CollectionEntry<"trainings">;
export function language(entry: Entry) {
  return (
    entry.data.lang ??
    (/\p{Script=Han}/u.test(entry.data.title + (entry.body ?? "")) ? "zh-CN" : "en")
  );
}
const buildTime = new Date(import.meta.env.BUILD_TIME ?? Date.now());
export async function loadContent() {
  const [posts, pages, trainings] = await Promise.all([
    getCollection("blog"),
    getCollection("pages"),
    getCollection("trainings"),
  ]);
  const all: Entry[] = [...posts, ...pages, ...trainings];
  const now = import.meta.env.LOCAL_PREVIEW ? new Date() : buildTime;
  all.sort(byPublication);
  const published = all.filter((entry) => isPublished(entry, now));
  return { published, details: import.meta.env.LOCAL_PREVIEW ? all : published };
}
export type ContentIndex = ReturnType<typeof contentIndex<Entry>>;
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
