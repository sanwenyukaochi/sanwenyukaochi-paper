export const taxonomies = ["categories", "tags"] as const;
export type Taxonomy = (typeof taxonomies)[number];
export const redirects = {
  "/about-me/": "/about/",
  "/blog/about-me/": "/about/",
  "/blog/projects/": "/projects/",
  "/blog/tutorials/": "/tutorials/",
  "/contact-me/": "/blog/contact-me/",
  "/privacy_policy/": "/blog/privacy_policy/",
  "/videos/": "/blog/videos/",
};

export function entrySlug(entry: { id: string; data: { slug?: string } }) {
  const file = entry.id
    .replace(/\/index$/, "")
    .split("/")
    .at(-1)!
    .replace(/^\d{4}-\d{2}-\d{2}-/, "");
  const slug = (entry.data.slug?.trim() ?? file).replace(/^\/+|\/+$/g, "");
  if (!slug.split("/").every((part) => /^[\p{L}\p{N}_-]+$/u.test(part)))
    throw Error("Invalid slug: " + slug);
  return slug;
}
export function entryPath(entry: { collection: string; id: string; data: { slug?: string } }) {
  const prefix = entry.collection === "pages" ? "/" : "/" + entry.collection + "/";
  return prefix + entrySlug(entry) + "/";
}
// Astro rest parameters omit the leading and trailing slash of a public URL.
export function routeParam(path: string) {
  return path.slice(1, -1);
}
export function markdownPath(path: string) {
  return path.replace(/\/$/, ".md");
}
// Map a URL pathname to the corresponding file in a static build.
export function outputPath(pathname: string) {
  const path = decodeURIComponent(pathname.slice(1));
  return pathname.endsWith("/") ? path + "index.html" : path;
}
export function slugify(name: string) {
  return name
    .normalize("NFC")
    .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
    .replace(/^-|-$/g, "");
}
export function termSlug(name: string) {
  const slug = slugify(name.toLowerCase());
  if (!slug) throw Error("Empty taxonomy slug for " + name);
  return slug;
}
export function taxonomyPath(field: Taxonomy, name?: string) {
  return "/" + field + "/" + (name === undefined ? "" : termSlug(name) + "/");
}
export function pagePath(base: string, page: number) {
  return page === 1 ? base : base + "page/" + page + "/";
}
const firstPageSuffix = "page/1/";
export function firstPageAlias(base: string) {
  return base + firstPageSuffix;
}
export function isFirstPageAlias(path: string) {
  const section = path.slice(0, -firstPageSuffix.length);
  return (
    path.endsWith(firstPageSuffix) &&
    /^\/(?:blog|pages|trainings|(?:categories|tags)\/[^/]+)\/$/.test(section)
  );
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
