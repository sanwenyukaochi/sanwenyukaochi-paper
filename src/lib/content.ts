import { getCollection, type CollectionEntry } from "astro:content";
import { isPublished, normalizeContentPath } from "./posts";

export type PageEntry = CollectionEntry<"pages">;
export type TrainingEntry = CollectionEntry<"trainings">;

function entrySlug(id: string): string {
  const path = id.replace(/\\/g, "/").replace(/\.(?:md|mdx)$/i, "");
  const withoutIndex = path.replace(/\/index$/i, "");
  return withoutIndex.split("/").at(-1) ?? withoutIndex;
}

function newestFirst<T extends { data: { date?: Date } }>(entries: T[]): T[] {
  return entries.sort(
    (a, b) => (b.data.date?.valueOf() ?? 0) - (a.data.date?.valueOf() ?? 0),
  );
}

export async function getAllPages(): Promise<PageEntry[]> {
  return newestFirst(await getCollection("pages"));
}

export async function getPublishedPages(): Promise<PageEntry[]> {
  return (await getAllPages()).filter(({ data }) => isPublished(data));
}

export async function getAllTrainings(): Promise<TrainingEntry[]> {
  return newestFirst(await getCollection("trainings"));
}

export async function getPublishedTrainings(): Promise<TrainingEntry[]> {
  return (await getAllTrainings()).filter(({ data }) => isPublished(data));
}

export function pageUrl(page: PageEntry): string {
  if (page.data.canonicalPath) return normalizeContentPath(page.data.canonicalPath);
  return normalizeContentPath(entrySlug(page.id));
}

export function trainingUrl(training: TrainingEntry): string {
  if (training.data.canonicalPath) return normalizeContentPath(training.data.canonicalPath);
  return `/trainings/${entrySlug(training.id)}/`;
}
