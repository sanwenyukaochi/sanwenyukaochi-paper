import { productionSite } from "../lib/site-mode";
import type { APIContext } from "astro";
import { plain } from "../lib/feeds";

export function GET({ site }: APIContext) {
  if (!productionSite) return plain("User-agent: *\nDisallow: /\n");
  const sitemap = new URL("sitemap-index.xml", site);
  return plain(
    `User-agent: *\nAllow: /\n\nSitemap: ${sitemap}\n# LLM index: ${new URL("llms.txt", site)}\n`,
  );
}
