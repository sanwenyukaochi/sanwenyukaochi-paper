import { mkdir, readdir, stat, copyFile, unlink } from "node:fs/promises";
import { dirname, extname, join, sep } from "node:path";
import sharp from "sharp";

const preview = process.argv.includes("--drafts");
const directories = ["images", "preview-images"];
const outputs = new Set();
const jobs = [];
for (const file of await readdir("raw-images", { recursive: true })) {
  const draft = file.split(sep).some((part) => part.toLowerCase() === "draft");
  if (draft && !preview) continue;
  if (!/\.(jpe?g|png|webp|gif|svg)$/i.test(file)) continue;
  const source = join("raw-images", file);
  const preserve = /\.(svg|gif)$/i.test(file);
  const name = preserve
    ? file
    : file.slice(0, -extname(file).length).replace(/\.md$/i, "") + ".webp";
  const { mtimeMs } = await stat(source);
  for (const size of directories) {
    const target = join(draft ? ".astro" : "public", size, name);
    if (outputs.has(target.toLowerCase())) throw Error("Image output collision: " + target);
    outputs.add(target.toLowerCase());
    jobs.push(async () => {
      const current = await stat(target).catch((error) => {
        if (error.code !== "ENOENT") throw error;
      });
      if (current?.size && current.mtimeMs >= mtimeMs) return;
      await mkdir(dirname(target), { recursive: true });
      if (preserve) return copyFile(source, target);
      const image = sharp(source).rotate();
      if (size === "preview-images") image.resize(600, 340, { fit: "cover" });
      await image.webp({ quality: size === "images" ? 82 : 80 }).toFile(target);
    });
  }
}
async function cleanStaleImages(dir) {
  await mkdir(dir, { recursive: true });
  for (const name of await readdir(dir, { recursive: true })) {
    const path = join(dir, name);
    if (
      /\.(webp|gif|svg)$/i.test(name) &&
      !outputs.has(path.toLowerCase()) &&
      (await stat(path)).isFile()
    )
      await unlink(path);
  }
}
for (const size of directories) {
  await cleanStaleImages(join("public", size));
  if (preview) await cleanStaleImages(join(".astro", size));
}
for (let i = 0; i < jobs.length; i += 4)
  await Promise.all(jobs.slice(i, i + 4).map((job) => job()));
console.log("Image outputs:", outputs.size);
