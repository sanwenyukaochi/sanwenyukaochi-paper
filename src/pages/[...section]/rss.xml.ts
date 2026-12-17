import type { APIContext } from "astro";
import { contentIndex, loadContent, sections, type Entry } from "../../lib/content";
import { routeParam } from "../../lib/paths";
import { feed } from "../../lib/feeds";
export async function getStaticPaths() {
  const { published } = await loadContent();
  const index = contentIndex(published);
  return [
    { params: { section: undefined }, props: { items: index.posts } },
    ...sections(index).map(({ url, name, items }) => ({
      params: { section: routeParam(url) },
      props: { name, items },
    })),
  ];
}
export function GET({ site, props }: APIContext<{ name?: string; items: Entry[] }>) {
  return feed(props.items, site!, props.name);
}
