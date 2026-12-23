import { SITE } from "../../config/site.ts";

function numberedPage(base: string, page: number) {
  return base + "page/" + page + "/";
}
export function pagePath(base: string, page: number) {
  return page === 1 ? base : numberedPage(base, page);
}
export function firstPageAlias(base: string) {
  return numberedPage(base, 1);
}
export function listingPaths(base: string, count: number) {
  const total = Math.max(1, Math.ceil(count / SITE.postsPerPage));
  return Array.from({ length: total }, (_, i) => pagePath(base, i + 1));
}
