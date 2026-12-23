import { mkdir, readdir, stat, copyFile, unlink, rmdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import sharp from "sharp";
import { buildOrigin } from "../../src/config/environment.ts";
import { planImages, sizes, type ImagePlan } from "./plan.ts";
import { readEntries } from "../authoring/articles.ts";

async function convert(source: string, target: string, preview: boolean) {
  const current = await stat(target).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
  });
  if (current?.size && current.mtimeMs >= (await stat(source)).mtimeMs) return;
  await mkdir(dirname(target), { recursive: true });
  if (/\.(svg|gif)$/i.test(source)) return copyFile(source, target);
  const image = sharp(source).rotate();
  if (preview) image.resize(600, 340, { fit: "cover" });
  await image.webp({ quality: preview ? 80 : 82 }).toFile(target);
}

async function removeStaleImages({ root, outputs }: ImagePlan) {
  for (const size of sizes) {
    const dir = join(root, size);
    await mkdir(dir, { recursive: true });
    const existing = await readdir(dir, { recursive: true, withFileTypes: true });
    for (const entry of existing) {
      if (!entry.isFile() || !/\.(webp|gif|svg)$/i.test(entry.name)) continue;
      const target = join(entry.parentPath, entry.name);
      const key = target.slice(root.length + 1).replaceAll("\\", "/");
      if (!outputs.has(key)) await unlink(target);
    }
    for (const entry of existing.reverse()) {
      if (!entry.isDirectory()) continue;
      const path = join(entry.parentPath, entry.name);
      if (!(await readdir(path)).length) await rmdir(path);
    }
  }
}

export async function optimizeImages(plan: ImagePlan) {
  await removeStaleImages(plan);
  const jobs = [...plan.outputs];
  for (let i = 0; i < jobs.length; i += 4)
    await Promise.all(
      jobs
        .slice(i, i + 4)
        .map(([output, { source, preview }]) => convert(source, join(plan.root, output), preview)),
    );
}

if (import.meta.main) {
  const plan = await planImages({
    entries: readEntries(),
    cutoff: new Date(),
    origin: buildOrigin(process.env),
  });
  await optimizeImages(plan);
  console.log("Public image outputs:", plan.outputs.size);
}
