import type { APIContext } from "astro";
import { plain } from "../lib/feeds";

export function GET({ site }: APIContext) {
  const sitemap = new URL("sitemap-index.xml", site);
  return plain(
    `User-agent: *\nAllow: /\n\nSitemap: ${sitemap}\n# LLM index: ${new URL("llms.txt", site)}\n`,
  );
}
