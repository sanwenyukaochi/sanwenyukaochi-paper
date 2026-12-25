import { pageResources } from "../content/metadata.ts";
import type { SourceEntry } from "../content/schema.ts";
import { entryPath } from "../routing/paths.ts";

function inlineText(value: string) {
  return value.replace(/\s+/g, " ").replace(/[\\[\]*_`<>~]/g, "\\$&");
}

export function markdownBody(entry: SourceEntry) {
  const body = entry.body ?? "";
  const items = pageResources(entry)?.items;
  if (!items?.length) return body;

  const list = items.map(({ title, url, lessons, description }) => {
    const href = new URL(url).href.replace(/[\\()]/g, "\\$&");
    const link = "- [" + inlineText(title) + "](" + href + ")";
    const line = [
      link,
      lessons != null && inlineText(String(lessons)),
      description && inlineText(description),
    ]
      .filter(Boolean)
      .join(" · ");
    // Preserve literal entities in text and URLs without escaping ordinary query separators.
    return line.replace(/&(?=[a-zA-Z0-9#]+;)/g, "\\&");
  });
  return [body.trimEnd(), list.join("\n")].filter(Boolean).join("\n\n");
}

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
      markdownBody(entry),
    ]
      .filter(Boolean)
      .join("\n\n") + "\n"
  );
}
