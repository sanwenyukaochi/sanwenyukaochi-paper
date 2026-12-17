import type { APIContext } from "astro";
import { loadContent, type Entry } from "../lib/content";
import { entryPath, routeParam } from "../lib/paths";
import { markdown, plain } from "../lib/feeds";
export async function getStaticPaths() {
  const { published } = await loadContent();
  return published.map((entry) => ({
    params: { path: routeParam(entryPath(entry)) },
    props: { entry },
  }));
}
export function GET({ site, props }: APIContext<{ entry: Entry }>) {
  return plain(markdown(props.entry, site!), "text/markdown");
}
