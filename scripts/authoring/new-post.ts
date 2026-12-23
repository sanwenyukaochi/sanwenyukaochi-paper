import { SITE } from "../../src/config/site.ts";
import { slugify } from "../../src/lib/routing/paths.ts";
import { mkdir, writeFile } from "node:fs/promises";
import { serializeMarkdown } from "./articles.ts";
const title = process.argv.slice(2).join(" ").trim();
const name = slugify(title.toLowerCase());
if (!name) throw Error('Usage: npm run post:new -- "Post title"');
const date = new Date().toISOString().slice(0, 10);
const directory = "src/content/blog/draft";
await mkdir(directory, { recursive: true });
const path = directory + "/" + date + "-" + name + ".md";
const fields = {
  title,
  slug: name,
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
