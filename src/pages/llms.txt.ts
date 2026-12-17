import type { APIContext } from "astro";
import { loadContent } from "../lib/content";
import { indexText, plain } from "../lib/feeds";
export async function GET({ site }: APIContext) {
  const { published } = await loadContent();
  return plain(indexText(published, site!));
}
