import type { APIContext } from "astro";
import { entries, blogPosts } from "../lib/content";
import { feed } from "../lib/feeds";
export async function GET({ site }: APIContext) {
  return feed(blogPosts(await entries()), site!);
}
