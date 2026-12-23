import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { schemas } from "./lib/content/schema.ts";

// Keep the source directory even if frontmatter supplies a public slug.
function markdownFiles(base: string, pattern = "**/*.md") {
  return glob({ base, pattern, generateId: ({ entry }) => entry.replace(/\.md$/, "") });
}

const blog = defineCollection({
  loader: markdownFiles(
    "./src/content/blog",
    import.meta.env.LOCAL_PREVIEW ? "{release,draft}/**/*.md" : "release/**/*.md",
  ),
  schema: schemas.blog,
});
const pages = defineCollection({
  loader: markdownFiles("./src/content/pages"),
  schema: schemas.pages,
});
const trainings = defineCollection({
  loader: markdownFiles("./src/content/trainings"),
  schema: schemas.trainings,
});
export const collections = { blog, pages, trainings };
