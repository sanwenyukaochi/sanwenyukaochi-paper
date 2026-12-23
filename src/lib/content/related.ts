import { termSlug } from "../routing/paths.ts";

export function relatedPosts<T extends { id: string; data: { categories: string[]; date: Date } }>(
  post: T,
  all: T[],
) {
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
