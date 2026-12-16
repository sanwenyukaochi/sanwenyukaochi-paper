import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { satteri } from "@astrojs/markdown-satteri";
import { callouts } from "./scripts/callouts.mjs";
const configured = process.env.SITE_URL || process.env.URL;
if ((process.env.NETLIFY || process.env.CONTEXT === "production") && !configured)
  throw Error("Missing SITE_URL or Netlify URL");
const url = new URL(configured || "http://localhost:4321/");
if (
  !["http:", "https:"].includes(url.protocol) ||
  url.pathname !== "/" ||
  url.search ||
  url.hash ||
  url.username ||
  url.password
)
  throw Error("Expected a site origin");
export default defineConfig({
  site: url.origin,
  output: "static",
  integrations: [sitemap({ filter: (path) => new URL(path).pathname !== "/videos/" })],
  redirects: { "/videos/": "/blog/videos/" },
  markdown: { processor: satteri({ hastPlugins: [callouts] }), shikiConfig: { theme: "monokai" } },
  vite: { define: { "import.meta.env.CONTEXT": JSON.stringify(process.env.CONTEXT ?? "") } },
});
