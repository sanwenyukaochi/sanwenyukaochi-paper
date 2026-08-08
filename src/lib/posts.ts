import { getCollection, type CollectionEntry } from "astro:content";

export type BlogPost = CollectionEntry<"blog">;

type PublicationData = {
  draft?: boolean;
  date?: Date;
};

/** Drafts are never public. Future-dated content is also withheld in production. */
export function isPublished(
  data: PublicationData,
  now = new Date(),
  production = import.meta.env.PROD,
): boolean {
  if (data.draft) return false;
  return !production || !data.date || data.date.valueOf() <= now.valueOf();
}

export function normalizeContentPath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed) return "/";

  const withLeadingSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return withLeadingSlash === "/" || withLeadingSlash.endsWith("/")
    ? withLeadingSlash
    : `${withLeadingSlash}/`;
}

export async function getAllPosts(): Promise<BlogPost[]> {
  const posts = await getCollection("blog");
  return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export async function getPublishedPosts(): Promise<BlogPost[]> {
  return (await getAllPosts()).filter(({ data }) => isPublished(data));
}

export function postSlug(post: BlogPost): string {
  if (post.data.slug) return post.data.slug.replace(/^\/+|\/+$/g, "");

  const path = post.id.replace(/\\/g, "/").replace(/\.(?:md|mdx)$/i, "");
  const withoutIndex = path.replace(/\/index$/i, "");
  const filename = withoutIndex.split("/").at(-1) ?? withoutIndex;
  return filename.replace(/^\d{4}-\d{2}-\d{2}-/, "");
}

export function postUrl(post: BlogPost): string {
  if (post.data.canonicalPath) return normalizeContentPath(post.data.canonicalPath);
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
  const terms = new Map<string, { name: string; count: number; slug: string }>();
  for (const post of posts) {
    for (const name of post.data[field]) {
      const slug = termSlug(name);
      if (!slug) continue;
      const existing = terms.get(slug);
      if (existing) existing.count += 1;
      else terms.set(slug, { name, count: 1, slug });
    }
  }
  return [...terms.values()].sort((a, b) => a.name.localeCompare(b.name));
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
