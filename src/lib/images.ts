import { entrySlug } from "./paths.ts";
import { isPublished } from "./publication.ts";
import type { SourceEntry } from "./schema.ts";

type Owners = Map<string, SourceEntry | null>;

// Keep conflicting claims until an actual file needs that name.
function claim(owners: Owners, name: string, entry: SourceEntry) {
  owners.set(name, owners.has(name) && owners.get(name) !== entry ? null : entry);
}

export function publicImageFilter(entries: SourceEntry[], cutoff: Date) {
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
    if (entry.data.image) claim(references, entry.data.image, entry);
  }

  return (path: string) => {
    if (/(^|\/)draft\//i.test(path)) return false;
    if (!/^blog\//i.test(path)) return true;
    if (!path.startsWith("blog/release/")) return false;
    const name = path.slice("blog/release/".length);
    const slash = name.lastIndexOf("/");
    const owner =
      slash < 0 ? covers.get(name.replace(/\.[^.]+$/, "")) : folders.get(name.slice(0, slash));
    const reference = references.get("/images/" + path);
    if (owner === null || (owner && reference !== undefined && reference !== owner))
      throw Error("Ambiguous image owner: " + path);
    return owner !== undefined && isPublished(owner, cutoff);
  };
}
