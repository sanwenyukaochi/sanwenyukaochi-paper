import { glob, mkdir, readdir, stat, copyFile, unlink, rmdir } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import sharp from "sharp";
import { entryPath } from "../src/lib/paths.ts";
import type { SourceEntry } from "../src/lib/schema.ts";
import { publishedEntries } from "./articles.ts";

const sizes = ["images", "preview-images"] as const;

function publicOwners(entries: SourceEntry[]) {
  const owners = new Set<string>();
  for (const entry of entries) {
    if (entry.collection !== "blog") continue;
    // Dedicated folders follow the slug. Older flat covers use the dated source filename.
    const slug = entryPath(entry).slice("/blog/".length, -1);
    owners.add(slug + "/");
    owners.add(slug);
    owners.add(entry.id.slice("release/".length));
  }
  return (path: string) => {
    if (!/^blog\//i.test(path)) return true;
    if (!path.startsWith("blog/release/")) return false;
    const name = path.slice("blog/release/".length);
    const slash = name.lastIndexOf("/");
    return owners.has(slash < 0 ? name.slice(0, -extname(name).length) : name.slice(0, slash + 1));
  };
}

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

export async function optimizeImages(entries: SourceEntry[] | "dev") {
  const local = entries === "dev";
  const root = local ? ".astro" : "public";
  const allowed = local ? undefined : publicOwners(entries);
  const outputs = new Set<string>();
  const jobs: (() => Promise<void>)[] = [];
  const exclude = local ? [] : ["**/draft/**", "**/draft"];
  for await (const file of glob("**/*", { cwd: "raw-images", exclude })) {
    const path = file.replaceAll("\\", "/");
    if (!/\.(jpe?g|png|webp|gif|svg)$/i.test(path)) continue;
    if (allowed && (!allowed(path) || /(^|\/)draft\//i.test(path))) continue;
    const name = path.replace(/(?:\.md)?\.(jpe?g|png|webp)$/i, ".webp");
    for (const size of sizes) {
      const output = size + "/" + name;
      if (outputs.has(output)) throw Error("Image output collision: " + output);
      outputs.add(output);
      jobs.push(() =>
        convert(join("raw-images", file), join(root, output), size === "preview-images"),
      );
    }
  }
  const keys = new Set([...outputs].map((path) => path.normalize().toLowerCase()));
  if (keys.size !== outputs.size) throw Error("Case-insensitive image output collision");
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
  for (let i = 0; i < jobs.length; i += 4)
    await Promise.all(jobs.slice(i, i + 4).map((job) => job()));
  return [...outputs].sort();
}

if (import.meta.main) {
  const outputs = await optimizeImages(publishedEntries(new Date()));
  console.log("Public image outputs:", outputs.length);
}
