import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const aliases = z.array(z.string()).default([]);
const terms = z.array(z.string()).default([]);

const book = z.object({
  title: z.string(),
  image: z.string().optional(),
  url: z.string().optional(),
  description: z.string().optional(),
});

const course = z.object({
  title: z.string(),
  lessons: z.union([z.string(), z.number()]).optional(),
  url: z.string().optional(),
  image: z.string().optional(),
  description: z.string().optional(),
});

const profile = z.object({
  image: z.string(),
  alt: z.string().optional(),
});

const sharedFields = {
  canonicalPath: z.string().optional(),
  aliases,
  layout: z.string().optional(),
  image: z.string().optional(),
  description: z.string().optional(),
  author: z.string().default("sanwenyukaochi"),
  updated: z.coerce.date().optional(),
  draft: z.boolean().default(false),
  toc: z.boolean().default(true),
  tags: terms,
  categories: terms,
  type: z.string().optional(),
  books: z.array(book).optional(),
  courses: z.array(course).optional(),
  profile: profile.optional(),
};

const blog = defineCollection({
  loader: glob({ base: "./src/content/blog", pattern: "**/*.{md,mdx}" }),
  schema: z.object({
    ...sharedFields,
    title: z.string(),
    description: z.string(),
    slug: z.string().optional(),
    date: z.coerce.date(),
  }),
});

const pages = defineCollection({
  loader: glob({ base: "./src/content/pages", pattern: "**/*.{md,mdx}" }),
  schema: z.object({
    ...sharedFields,
    title: z.string(),
    date: z.coerce.date().optional(),
  }),
});

const trainings = defineCollection({
  loader: glob({ base: "./src/content/trainings", pattern: "**/*.{md,mdx}" }),
  schema: z.object({
    ...sharedFields,
    title: z.string(),
    date: z.coerce.date(),
  }),
});

export const collections = { blog, pages, trainings };
