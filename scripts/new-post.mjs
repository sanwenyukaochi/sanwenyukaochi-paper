import { SITE } from "../src/config.ts";
import { slugify } from "../src/lib/paths.ts";
import { mkdir, writeFile } from "node:fs/promises";
import { serializeMarkdown } from "./articles.mjs";
const title = process.argv.slice(2).join(" ").trim();
const name = slugify(title);
if (!name) throw Error('Usage: npm run post:new -- "Post title"');
const date = new Date().toISOString().slice(0, 10);
const directory = "src/content/blog/draft";
await mkdir(directory, { recursive: true });
const path = directory + "/" + date + "-" + name + ".md";
const fields = {
  title,
  description: "",
  date,
  author: SITE.author,
  draft: true,
  toc: true,
  tags: [],
  categories: [],
};
await writeFile(path, serializeMarkdown(fields), { flag: "wx" });
console.log(path);
