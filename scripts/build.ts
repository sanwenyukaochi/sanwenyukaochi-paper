import { writeFile, rm } from "node:fs/promises";
import { build } from "astro";
import { buildOrigin } from "../src/lib/environment.ts";
import { isPublished } from "../src/lib/publication.ts";
import { readEntries } from "./articles.ts";
import { optimizeImages, publicImagePlan } from "./optimize-images.ts";
import { publicationPlan } from "./publication-plan.ts";

export async function buildSite(cutoff: Date) {
  const entries = readEntries();
  const published = entries.filter((entry) => isPublished(entry, cutoff));
  const plan = publicationPlan(published, buildOrigin(process.env), cutoff);
  const snapshot = ".astro/publication.json";
  await rm(snapshot, { force: true });
  const imagePlan = await publicImagePlan(entries, cutoff);
  const images = [...imagePlan.outputs.keys()].sort();
  await optimizeImages(imagePlan);
  const production = process.env.CONTEXT === "production";
  await build({
    vite: { define: { "import.meta.env.BUILD_TIME": JSON.stringify(plan.cutoff) } },
  });
  await writeFile(snapshot, JSON.stringify({ ...plan, production, images }, null, 2));
}

if (import.meta.main) await buildSite(new Date());
