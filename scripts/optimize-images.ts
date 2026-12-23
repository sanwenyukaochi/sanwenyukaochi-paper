import { glob, mkdir, readdir, stat, copyFile, unlink, rmdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import sharp from "sharp";
import { publicImageFilter } from "../src/lib/images.ts";
import type { SourceEntry } from "../src/lib/schema.ts";
import { readEntries } from "./articles.ts";

const sizes = ["images", "preview-images"] as const;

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

async function planImages(allow: "dev" | ((path: string) => boolean)) {
  const outputs = new Map<string, { source: string; preview: boolean }>();
  const exclude = allow === "dev" ? [] : ["**/draft/**", "**/draft"];
  for await (const file of glob("**/*", { cwd: "raw-images", exclude })) {
    const path = file.replaceAll("\\", "/");
    if (!/\.(jpe?g|png|webp|gif|svg)$/i.test(path)) continue;
    const name = path.replace(/(?:\.md)?\.(jpe?g|png|webp)$/i, ".webp");
    if (allow !== "dev" && !allow(name)) continue;
    for (const size of sizes) {
      const output = size + "/" + name;
      if (outputs.has(output)) throw Error("Image output collision: " + output);
      outputs.set(output, { source: join("raw-images", file), preview: size === "preview-images" });
    }
  }
  const keys = new Set([...outputs.keys()].map((path) => path.normalize().toLowerCase()));
  if (keys.size !== outputs.size) throw Error("Case-insensitive image output collision");
  return { root: allow === "dev" ? ".astro" : "public", outputs };
}

export function publicImagePlan(entries: SourceEntry[], cutoff: Date) {
  return planImages(publicImageFilter(entries, cutoff));
}

export async function previewImages() {
  await optimizeImages(await planImages("dev"));
}

export async function optimizeImages({ root, outputs }: Awaited<ReturnType<typeof planImages>>) {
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
  const jobs = [...outputs];
  for (let i = 0; i < jobs.length; i += 4)
    await Promise.all(
      jobs
        .slice(i, i + 4)
        .map(([output, { source, preview }]) => convert(source, join(root, output), preview)),
    );
}

if (import.meta.main) {
  const plan = await publicImagePlan(readEntries(), new Date());
  await optimizeImages(plan);
  console.log("Public image outputs:", plan.outputs.size);
}
