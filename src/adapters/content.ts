import { getCollection, type CollectionEntry } from "astro:content";
import { isPublished } from "../lib/publication/publication.ts";
import { byPublication, type ContentIndex as Index } from "../lib/content/listings.ts";
export type Post = CollectionEntry<"blog">;
export type Entry = Post | CollectionEntry<"pages"> | CollectionEntry<"trainings">;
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
export type ContentIndex = Index<Entry>;
