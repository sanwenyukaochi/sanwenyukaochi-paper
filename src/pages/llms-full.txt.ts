import type { APIContext } from "astro";
import { loadContent } from "../lib/content";
import { markdown, plain } from "../lib/feeds";
export async function GET({ site }: APIContext) {
  const { published } = await loadContent();
  return plain(published.map((entry) => markdown(entry, site!)).join("\n"));
}
