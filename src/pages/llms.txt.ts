import type { APIContext } from "astro";
import { loadContent } from "../adapters/content.ts";
import { indexText } from "../lib/output/llms.ts";
import { plain } from "../adapters/response.ts";
export async function GET({ site }: APIContext) {
  const { published } = await loadContent();
  return plain(indexText(published, site!));
}
