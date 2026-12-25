import { pageResources } from "../content/metadata.ts";
import type { SourceEntry } from "../content/schema.ts";
import { entryPath } from "../routing/paths.ts";

// Preserve literal entities without escaping ordinary query separators.
function escapeEntities(value: string) {
  return value.replace(/&(?=[a-zA-Z0-9#]+;)/g, "\\&");
}

function inlineText(value: string) {
  return escapeEntities(value.replace(/\s+/g, " ").replace(/[\\[\]*_`<>~]/g, "\\$&"));
}

function resourceDetail(value: string) {
  // Satteri treats backslashes inside bare URLs as part of the destination.
  return value
    .split(/(\b(?:https?:\/\/|www\.)[^\s<>\\[\]`]+)/gi)
    .map((part, index) => (index % 2 === 0 ? inlineText(part) : part))
    .join("");
}

export function markdownBody(entry: SourceEntry) {
  const body = entry.body ?? "";
  const items = pageResources(entry)?.items;
  if (!items?.length) return body;

  const list = items.map(({ title, url, lessons, description }) => {
    const href = new URL(url).href.replace(/[\\()]/g, "\\$&");
    const link = "- [" + inlineText(title) + "](" + escapeEntities(href) + ")";
    return [
      link,
      lessons != null && resourceDetail(String(lessons)),
      description && resourceDetail(description),
    ]
      .filter(Boolean)
      .join(" · ");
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
