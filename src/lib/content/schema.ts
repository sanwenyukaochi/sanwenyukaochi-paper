import { z } from "zod";
import { SITE } from "../../config/site.ts";
import { utcDate } from "../publication/publication.ts";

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

export const schemas = {
  blog: z
    .object({ ...fields, description: z.string(), date, toc: z.boolean().default(true) })
    .refine(
      (data) => data.draft || data.description.trim().length > 0,
      "Published posts need a description",
    ),
  pages: z.object({
    ...fields,
    template: z.enum(["about", "books", "courses", "support", "page"]).default("page"),
    profile: z.object({ image: text, alt: text.optional() }).optional(),
    books: z.array(resource).default([]),
    courses: z.array(resource).default([]),
  }),

  trainings: z.object({ ...fields, date, toc: z.boolean().default(true) }),
};

export type SourceEntry = {
  [K in keyof typeof schemas]: {
    body?: string;
    id: string;
    collection: K;
    data: z.output<(typeof schemas)[K]>;
  };
}[keyof typeof schemas];
