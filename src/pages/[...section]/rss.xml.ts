import type { APIContext } from "astro";
import { contentIndex, loadContent, sections, type Entry } from "../../lib/content";
import { routeParam } from "../../lib/paths";
import { feed } from "../../lib/feeds";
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
