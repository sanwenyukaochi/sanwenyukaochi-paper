import { mkdir, readdir } from "node:fs/promises";
import { dirname, extname, join, parse, relative } from "node:path";
import sharp from "sharp";

const sourceDirectory = "public/raw-images";
const imageDirectory = "public/images";
const previewDirectory = "public/preview-images";
const supported = new Set([".jpg", ".jpeg", ".png"]);

await Promise.all([
  mkdir(imageDirectory, { recursive: true }),
  mkdir(previewDirectory, { recursive: true }),
]);

async function findSourceImages(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const paths = await Promise.all(entries.map((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return findSourceImages(path);
    if (entry.isFile() && supported.has(extname(entry.name).toLowerCase())) return [path];
    return [];
  }));
  return paths.flat();
}

const files = await findSourceImages(sourceDirectory);

await Promise.all(files.map(async (input) => {
  const sourcePath = relative(sourceDirectory, input);
  const parsed = parse(sourcePath);
  const outputName = `${parsed.name.replace(/\.md$/i, "")}.webp`;
  const outputPath = join(parsed.dir, outputName);
  const imageOutput = join(imageDirectory, outputPath);
  const previewOutput = join(previewDirectory, outputPath);

  await Promise.all([
    mkdir(dirname(imageOutput), { recursive: true }),
    mkdir(dirname(previewOutput), { recursive: true }),
  ]);
  await Promise.all([
    sharp(input).webp({ quality: 82 }).toFile(imageOutput),
    sharp(input).resize(600, 340, { fit: "cover" }).webp({ quality: 80 }).toFile(previewOutput),
  ]);
}));

console.log(`Converted ${files.length} source images into ${files.length * 2} WebP files.`);
