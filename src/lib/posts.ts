import { getCollection, type CollectionEntry } from "astro:content";

export type BlogPost = CollectionEntry<"blog">;

export async function getAllPosts(): Promise<BlogPost[]> {
  const posts = await getCollection("blog");
  return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export async function getPublishedPosts(): Promise<BlogPost[]> {
  return (await getAllPosts()).filter(({ data }) => !data.draft);
}

export function postSlug(post: BlogPost): string {
  if (post.data.slug) return post.data.slug;

  const filename = post.id.split("/").at(-1) ?? post.id;
  return filename.replace(/\/index$/, "").replace(/^\d{4}-\d{2}-\d{2}-/, "");
}

export function postUrl(post: BlogPost): string {
  return `/blog/${postSlug(post)}/`;
}

export function termSlug(term: string): string {
  return term
    .normalize("NFKD")
    .toLowerCase()
    .trim()
    .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
    .replace(/^-|-$/g, "");
}

export function uniqueTerms(posts: BlogPost[], field: "tags" | "categories") {
  const counts = new Map<string, number>();
  for (const post of posts) {
    for (const term of post.data[field]) counts.set(term, (counts.get(term) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count, slug: termSlug(name) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function relatedPosts(post: BlogPost, posts: BlogPost[], limit = 3) {
  const terms = new Set([...post.data.tags, ...post.data.categories]);
  return posts
    .filter((candidate) => candidate.id !== post.id)
    .map((candidate) => ({
      post: candidate,
      score: [...candidate.data.tags, ...candidate.data.categories].filter((term) => terms.has(term)).length,
    }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || b.post.data.date.valueOf() - a.post.data.date.valueOf())
    .slice(0, limit)
    .map(({ post: candidate }) => candidate);
}
