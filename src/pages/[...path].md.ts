import type { APIContext } from "astro";
import { entries, type Entry } from "../lib/content";
import { entryPath } from "../lib/paths";
import { markdown, plain } from "../lib/feeds";
export async function getStaticPaths() {
  return (await entries()).map((entry) => ({
    params: { path: entryPath(entry).slice(1, -1) },
    props: { entry },
  }));
}
export function GET({ site, props }: APIContext<{ entry: Entry }>) {
  return plain(markdown(props.entry, site!), "text/markdown");
}
