import type { APIContext } from "astro";
import { entries, sections, type Entry } from "../../lib/content";
import { feed } from "../../lib/feeds";
export async function getStaticPaths() {
  const all = await entries();
  return sections(all).map(({ url, name, items }) => ({
    params: { section: url.slice(1, -1) },
    props: { name, items },
  }));
}
export function GET({ site, props }: APIContext<{ name: string; items: Entry[] }>) {
  return feed(props.items, site!, props.name);
}
