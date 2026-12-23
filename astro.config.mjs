import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { satteri } from "@astrojs/markdown-satteri";
import { callouts, tables } from "./scripts/callouts.mjs";
import { redirects } from "./src/lib/paths.ts";
import { theme } from "./src/styles/monokai.mjs";
import { buildOrigin } from "./src/lib/environment.ts";
import { localPreview } from "./scripts/local-preview.ts";

const development = process.env.NODE_ENV === "development";
export default defineConfig({
  site: buildOrigin(process.env),
  output: "static",
  integrations: [
    localPreview,
    sitemap({
      filter: (url) => {
        const { pathname } = new URL(url);
        const firstPage = /^\/(?:blog|pages|trainings|(?:categories|tags)\/[^/]+)\/page\/1\/$/;
        return !Object.hasOwn(redirects, pathname) && !firstPage.test(pathname);
      },
    }),
  ],
  redirects,
  markdown: { processor: satteri({ hastPlugins: [callouts, tables] }), shikiConfig: { theme } },
  vite: {
    define: { "import.meta.env.CONTEXT": JSON.stringify(process.env.CONTEXT ?? "") },
    // Astro check and build also optimize dependencies, with different Vite options.
    cacheDir: development ? "node_modules/.vite-dev" : "node_modules/.vite",
    server: {
      watch: { ignored: ["**/.reference/**", "**/playwright-report/**", "**/tests/baselines/**"] },
    },
  },
});
