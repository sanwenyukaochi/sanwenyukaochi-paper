import type { APIContext } from "astro";
import { entries } from "../lib/content";
import { indexText, plain } from "../lib/feeds";
export async function GET({ site }: APIContext) {
  return plain(indexText(await entries(), site!));
}
