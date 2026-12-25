import { regexes } from "zod";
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

function markdownLink(label: string, href: string) {
  const target = escapeEntities(href.replace(/[\\()]/g, "\\$&"));
  return "[" + inlineText(label) + "](" + target + ")";
}

function detailLink(label: string) {
  const needsScheme = /^www\./i.test(label);
  const href = needsScheme ? "http://" + label : label;
  const url = URL.parse(href);
  // URL.parse accepts placeholder hosts such as {host} and *.example.org.
  if (!url || !regexes.hostname.test(url.hostname) || /[{}]/.test(label)) {
    // Break the prefix at a Markdown node boundary so GFM cannot relink a template.
    return inlineText(label).replace(/\b(?:https?:(?=\/\/\w)|www(?=\.))/gi, "$&<!---->");
  }
  return needsScheme ? markdownLink(label, href) : "<" + label + ">";
}

function resourceDetail(value: string) {
  // Keep sentence punctuation outside links, including Chinese prose without spaces.
  const webAddress = /\b(?:https?:\/\/|www\.)[^\s<>"`\\，。！？；：、（）【】《》“”‘’]+/gi;
  let output = "";
  let start = 0;
  for (const match of value.matchAll(webAddress)) {
    let label = match[0].replace(/[.,!?;:]+$/, "");
    const before = value[match.index - 1];
    if ((before === "(" && label.endsWith(")")) || (before === "[" && label.endsWith("]")))
      label = label.slice(0, -1);

    output += inlineText(value.slice(start, match.index)) + detailLink(label);
    start = match.index + label.length;
  }
  return output + inlineText(value.slice(start));
}

export function markdownBody(entry: SourceEntry) {
  const body = entry.body ?? "";
  const items = pageResources(entry)?.items;
  if (!items?.length) return body;

  const list = items.map(({ title, url, lessons, description }) =>
    [
      "- " + markdownLink(title, new URL(url).href),
      lessons != null && resourceDetail(String(lessons)),
      description && resourceDetail(description),
    ]
      .filter(Boolean)
      .join(" · "),
  );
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
