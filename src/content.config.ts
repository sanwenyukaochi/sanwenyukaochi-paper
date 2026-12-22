import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { SITE } from "./config";
import { utcDate } from "./lib/publication";

// Keep the source directory even if frontmatter supplies a public slug.
function markdownFiles(base: string, pattern = "**/*.md") {
  return glob({ base, pattern, generateId: ({ entry }) => entry.replace(/\.md$/, "") });
}
const text = z.string().trim().min(1);
const labels = z
  .array(text.normalize())
  .default([])
  .transform((names) => {
    const seen = new Set<string>();
    return names.filter((name) => {
      const key = name.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  });
const date = z.union([z.date(), z.string()]).transform(utcDate);
const resource = z.object({
  title: text,
  url: z.httpUrl(),
  image: text.optional(),
  lessons: z.union([text, z.number()]).optional(),
  description: text.optional(),
});
const fields = {
  title: text,
  description: text.optional(),
  date: date.optional(),
  updated: date.optional(),
  author: text.default(SITE.author),
  lang: z.enum(["en", "zh-CN"]).optional(),
  slug: text.optional(),
  canonical: z
    .httpUrl()
    .transform((url) => new URL(url).href)
    .optional(),
  draft: z.boolean().default(false),
  image: text.optional(),
  tags: labels,
  categories: labels,
  toc: z.boolean().default(false),
};
const blog = defineCollection({
  loader: markdownFiles("./src/content/blog", "{release,draft}/**/*.md"),
  schema: z
    .object({ ...fields, description: z.string(), date, toc: z.boolean().default(true) })
    .refine(
      (data) => data.draft || data.description.trim().length > 0,
      "Published posts need a description",
    ),
});
const pages = defineCollection({
  loader: markdownFiles("./src/content/pages"),
  schema: z.object({
    ...fields,
    template: z.enum(["about", "books", "courses", "support", "page"]).default("page"),
    profile: z.object({ image: text, alt: text.optional() }).optional(),
    books: z.array(resource).default([]),
    courses: z.array(resource).default([]),
  }),
});
const trainings = defineCollection({
  loader: markdownFiles("./src/content/trainings"),
  schema: z.object({ ...fields, date, toc: z.boolean().default(true) }),
});
export const collections = { blog, pages, trainings };
