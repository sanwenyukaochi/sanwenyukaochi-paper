import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

const site = process.env.SITE_URL ?? process.env.URL ?? "https://sanwenyukaochi.github.io/";

export default defineConfig({
  site,
  output: "static",
  integrations: [sitemap()],
  markdown: {
    shikiConfig: { theme: "github-dark" },
  },
  vite: {
    environments: {
      astro: {
        optimizeDeps: {
          include: ["picomatch", "tinyglobby"],
        },
      },
    },
  },
});
