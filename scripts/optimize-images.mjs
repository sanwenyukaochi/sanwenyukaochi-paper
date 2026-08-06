import { mkdir, readdir } from "node:fs/promises";
import { extname, join, parse } from "node:path";
import sharp from "sharp";

const sourceDirectory = "public/raw-images";
const imageDirectory = "public/images";
const previewDirectory = "public/preview-images";
const supported = new Set([".jpg", ".jpeg", ".png"]);

await Promise.all([
  mkdir(imageDirectory, { recursive: true }),
  mkdir(previewDirectory, { recursive: true }),
]);

const files = (await readdir(sourceDirectory, { withFileTypes: true }))
  .filter((entry) => entry.isFile() && supported.has(extname(entry.name).toLowerCase()))
  .map((entry) => entry.name);

await Promise.all(files.flatMap((file) => {
  const input = join(sourceDirectory, file);
  const outputName = `${parse(file).name}.webp`;
  return [
    sharp(input).webp({ quality: 82 }).toFile(join(imageDirectory, outputName)),
    sharp(input).resize(600, 340, { fit: "cover" }).webp({ quality: 80 }).toFile(join(previewDirectory, outputName)),
  ];
}));

console.log(`Converted ${files.length} source images into ${files.length * 2} WebP files.`);
