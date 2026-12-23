import type { SourceEntry } from "../content/schema.ts";
import { entryPath } from "../routing/paths.ts";

export function markdown(entry: SourceEntry, site: URL) {
  const { title, author, description, date, updated, tags, canonical } = entry.data;
  const publishedDay = date?.toISOString().slice(0, 10);
  const updatedDay = updated?.toISOString().slice(0, 10);
  const fields = [
    "Author: [" + author + "](" + site.href + ")",
    publishedDay && "Published: " + publishedDay,
    updatedDay && updatedDay !== publishedDay && "Updated: " + updatedDay,
    tags.length ? "Topics: " + tags.join(", ") : null,
    "Canonical: " + new URL(canonical ?? entryPath(entry), site).href,
  ];
  return (
    [
      "# " + title,
      description && "> " + description,
      fields.filter(Boolean).join(" | "),
      entry.body,
    ]
      .filter(Boolean)
      .join("\n\n") + "\n"
  );
}
