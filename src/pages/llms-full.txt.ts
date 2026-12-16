import type { APIContext } from "astro";
import { entries } from "../lib/content";
import { markdown, plain } from "../lib/feeds";
export async function GET({ site }: APIContext) {
  return plain((await entries()).map((entry) => markdown(entry, site!)).join("\n"));
}
