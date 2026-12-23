import { glob } from "node:fs/promises";
import { join } from "node:path";
import { publicImageFilter, imageKey } from "../../src/lib/publication/images.ts";
import type { SourceEntry } from "../../src/lib/content/schema.ts";

export const sizes = ["images", "preview-images"] as const;
interface Publication {
  entries: SourceEntry[];
  cutoff: Date;
  origin: string;
}

export async function planImages(mode: "dev" | Publication) {
  const allow =
    mode === "dev" ? undefined : publicImageFilter(mode.entries, mode.cutoff, mode.origin);
  const outputs = new Map<string, { source: string; preview: boolean }>();
  const exclude = mode === "dev" ? [] : ["**/draft/**", "**/draft"];
  for await (const file of glob("**/*", { cwd: "raw-images", exclude })) {
    const path = file.replaceAll("\\", "/");
    if (!/\.(jpe?g|png|webp|gif|svg)$/i.test(path)) continue;
    const name = path.replace(/(?:\.md)?\.(jpe?g|png|webp)$/i, ".webp");
    if (allow && !allow(name)) continue;
    for (const size of sizes) {
      const output = size + "/" + name;
      if (outputs.has(output)) throw Error("Image output collision: " + output);
      outputs.set(output, { source: join("raw-images", file), preview: size === "preview-images" });
    }
  }
  const keys = new Set([...outputs.keys()].map(imageKey));
  if (keys.size !== outputs.size) throw Error("Case-insensitive image output collision");
  return { root: mode === "dev" ? ".astro" : "public", outputs };
}

export type ImagePlan = Awaited<ReturnType<typeof planImages>>;
