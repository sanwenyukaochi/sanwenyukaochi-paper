import { entrySlug } from "../routing/paths.ts";
import { isPublished } from "./publication.ts";
import type { SourceEntry } from "../content/schema.ts";

// Use the same key for equivalent local URLs and generated filenames.
export function imageKey(path: string) {
  return path.normalize("NFC").toLowerCase();
}

type ImageEntry = Pick<SourceEntry, "collection" | "id"> & {
  data: Pick<SourceEntry["data"], "slug" | "image" | "date" | "draft">;
};
type Owners = Map<string, ImageEntry | null>;

// Keep conflicting claims until an actual file needs that name.
function claim(owners: Owners, name: string, entry: ImageEntry) {
  const key = imageKey(name);
  owners.set(key, owners.has(key) && owners.get(key) !== entry ? null : entry);
}

function coverReference(entry: ImageEntry, origin: string) {
  if (!entry.data.image) return;
  try {
    const url = new URL(entry.data.image, origin);
    if (url.origin !== origin) return;

    // Match the directory first. Shared filenames need no decoding for ownership.
    const [, root, section, stage, ...file] = url.pathname.split(/\/|%2f/i);
    if (
      !file.length ||
      !/^(?:preview-)?images$/i.test(decodeURIComponent(root)) ||
      decodeURIComponent(section).toLowerCase() !== "blog" ||
      decodeURIComponent(stage).toLowerCase() !== "release"
    )
      return;
    return "blog/release/" + decodeURIComponent(file.join("/"));
  } catch (cause) {
    throw Error(
      `Invalid cover URL in src/content/blog/${entry.id}.md. Check the URL and percent encoding.`,
      { cause },
    );
  }
}

export function publicImageFilter(entries: readonly ImageEntry[], cutoff: Date, origin: string) {
  const folders: Owners = new Map();
  const covers: Owners = new Map();
  const references: Owners = new Map();
  for (const entry of entries) {
    if (entry.collection !== "blog" || !entry.id.startsWith("release/")) continue;
    const slug = entrySlug(entry);
    claim(folders, slug, entry);
    // Only flat legacy covers may use the source filename instead of the slug.
    const source = entry.id.slice("release/".length);
    if (!slug.includes("/")) claim(covers, slug, entry);
    if (!source.includes("/")) claim(covers, source, entry);
    const reference = coverReference(entry, origin);
    if (reference) claim(references, reference, entry);
  }

  return (path: string) => {
    if (/(^|\/)draft\//i.test(path)) return false;
    if (!/^blog\//i.test(path)) return true;
    if (!path.startsWith("blog/release/")) return false;
    const key = imageKey(path);
    const name = key.slice("blog/release/".length);
    const slash = name.lastIndexOf("/");
    const owner =
      slash < 0 ? covers.get(name.replace(/\.[^.]+$/, "")) : folders.get(name.slice(0, slash));
    const reference = references.get(key);
    if (owner === null || (owner && reference !== undefined && reference !== owner))
      throw Error("Ambiguous image owner: " + path);
    return owner !== undefined && isPublished(owner, cutoff);
  };
}
