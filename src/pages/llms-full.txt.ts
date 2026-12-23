import type { APIContext } from "astro";
import { loadContent } from "../adapters/content.ts";
import { markdown } from "../lib/output/markdown.ts";
import { plain } from "../adapters/response.ts";
export async function GET({ site }: APIContext) {
  const { published } = await loadContent();
  return plain(published.map((entry) => markdown(entry, site!)).join("\n"));
}
