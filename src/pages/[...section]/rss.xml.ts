import type { APIContext } from "astro";
import { contentIndex, sections } from "../../lib/content/listings.ts";
import { loadContent, type Entry } from "../../adapters/content.ts";
import { routeParam } from "../../lib/routing/paths.ts";
import { feed } from "../../adapters/rss.ts";
export async function getStaticPaths() {
  const { published } = await loadContent();
  const index = contentIndex(published);
  return [
    { params: { section: undefined }, props: { items: published } },
    ...sections(index).map(({ url, name, items }) => ({
      params: { section: routeParam(url) },
      props: { name, items, url },
    })),
  ];
}
export function GET({ site, props }: APIContext<{ name?: string; items: Entry[]; url?: string }>) {
  return feed(props.items, new URL(props.url ?? "/", site), props.name);
}
