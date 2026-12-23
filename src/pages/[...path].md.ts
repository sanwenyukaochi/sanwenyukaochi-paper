import type { APIContext } from "astro";
import { loadContent, type Entry } from "../adapters/content.ts";
import { entryPath, routeParam } from "../lib/routing/paths.ts";
import { markdown } from "../lib/output/markdown.ts";
import { plain } from "../adapters/response.ts";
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
