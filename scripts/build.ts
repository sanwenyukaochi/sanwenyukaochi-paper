import { writeFile, rm } from "node:fs/promises";
import { build } from "astro";
import { buildOrigin } from "../src/lib/environment.ts";
import { publishedEntries } from "./articles.ts";
import { optimizeImages } from "./optimize-images.ts";
import { publicationPlan } from "./publication-plan.ts";

export async function buildSite(cutoff: Date) {
  const entries = publishedEntries(cutoff);
  const plan = publicationPlan(entries, buildOrigin(process.env), cutoff);
  const snapshot = ".astro/publication.json";
  await rm(snapshot, { force: true });
  const images = await optimizeImages(entries);
  const production = process.env.CONTEXT === "production";
  await build({
    vite: { define: { "import.meta.env.BUILD_TIME": JSON.stringify(plan.cutoff) } },
  });
  await writeFile(snapshot, JSON.stringify({ ...plan, production, images }, null, 2));
}

if (import.meta.main) await buildSite(new Date());
