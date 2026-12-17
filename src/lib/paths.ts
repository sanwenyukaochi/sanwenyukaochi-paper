export const taxonomies = ["categories", "tags"] as const;
export type Taxonomy = (typeof taxonomies)[number];

export function entryPath(entry: { collection: string; id: string; data: { slug?: string } }) {
  const file = entry.id
    .replace(/\/index$/, "")
    .split("/")
    .at(-1)!
    .replace(/^\d{4}-\d{2}-\d{2}-/, "");
  const slug = (entry.data.slug ?? file).replace(/^\/+|\/+$/g, "");
  if (!slug.split("/").every((part) => /^[\p{L}\p{N}_-]+$/u.test(part)))
    throw Error("Invalid slug: " + slug);
  const prefix = entry.collection === "pages" ? "/" : "/" + entry.collection + "/";
  return prefix + slug + "/";
}
// Astro rest parameters omit the leading and trailing slash of a public URL.
export function routeParam(path: string) {
  return path.slice(1, -1);
}
export function markdownPath(path: string) {
  return path.replace(/\/$/, ".md");
}
export function termSlug(name: string) {
  const slug = name
    .normalize("NFC")
    .toLowerCase()
    .trim()
    .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
    .replace(/^-|-$/g, "");
  if (!slug) throw Error("Empty taxonomy slug for " + name);
  return slug;
}
export function taxonomyPath(field: Taxonomy, name?: string) {
  return "/" + field + "/" + (name === undefined ? "" : termSlug(name) + "/");
}
export function pagePath(base: string, page: number) {
  return page === 1 ? base : base + "page/" + page + "/";
}
export function previewPath(image: string) {
  return image.replace(/^\/images\//, "/preview-images/");
}
export function assertUnique(paths: string[]) {
  const seen = new Set<string>();
  for (const path of paths) {
    const key = path.normalize("NFC").toLowerCase();
    if (seen.has(key)) throw Error("Duplicate URL: " + path);
    seen.add(key);
  }
}
