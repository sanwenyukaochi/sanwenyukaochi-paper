import { writeFile, rm } from "node:fs/promises";
import { build } from "astro";
import sitemap from "@astrojs/sitemap";
import { buildOrigin } from "../../src/config/environment.ts";
import { isPublished } from "../../src/lib/publication/publication.ts";
import { readEntries } from "../authoring/articles.ts";
import { planImages } from "../images/plan.ts";
import { optimizeImages } from "../images/optimize.ts";
import { publicationPlan } from "./publication-plan.ts";

export async function buildSite(cutoff: Date) {
  const entries = readEntries();
  const published = entries.filter((entry) => isPublished(entry, cutoff));
  const plan = publicationPlan(published, buildOrigin(process.env), cutoff);
  const snapshot = ".astro/publication.json";
  await rm(snapshot, { force: true });
  const imagePlan = await planImages({ entries, cutoff, origin: plan.origin });
  const images = [...imagePlan.outputs.keys()].sort();
  await optimizeImages(imagePlan);
  const production = process.env.CONTEXT === "production";
  await build({
    integrations: [
      sitemap({
        filter: (url) => !Object.hasOwn(plan.aliases, decodeURI(new URL(url).pathname)),
      }),
    ],
    vite: { define: { "import.meta.env.BUILD_TIME": JSON.stringify(plan.cutoff) } },
  });
  await writeFile(snapshot, JSON.stringify({ ...plan, production, images }, null, 2));
}

if (import.meta.main) await buildSite(new Date());
