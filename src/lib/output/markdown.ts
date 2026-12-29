import { regexes } from "zod";
import { pageResources } from "../content/metadata.ts";
import type { SourceEntry } from "../content/schema.ts";
import { entryPath } from "../routing/paths.ts";

// Preserve literal entities without escaping ordinary query separators.
function escapeEntities(value: string) {
  return value.replace(/&(?=[a-zA-Z0-9#]+;)/g, "\\&");
}

function inlineText(value: string) {
  // Protect literal text from Markdown syntax and smart punctuation.
  const special = /[\\[\]*_`<>~!'"]|-(?=-)|\.(?=\.\.)/g;
  return escapeEntities(value.replace(/\s+/g, " ").replace(special, "\\$&"));
}

function markdownLink(label: string, href: string) {
  const target = escapeEntities(href.replace(/[\\()]/g, "\\$&"));
  return "[" + inlineText(label) + "](" + target + ")";
}

function addressLabel(candidate: string, quoted: boolean) {
  // Only trailing punctuation and unmatched closing brackets belong to the prose.
  const closing: string[] = [];
  let end = 0;
  for (let i = 0; i < candidate.length; i++) {
    const char = candidate[i];
    if (char === "(") closing.push(")");
    else if (char === "[") closing.push("]");
    else if (char === ")" || char === "]") {
      if (closing.at(-1) !== char) continue;
      closing.pop();
    }
    if (!/[.,!?;:]/.test(char)) end = i + 1;
  }
  if (quoted && candidate[end - 1] === "'") end--;
  return candidate.slice(0, end);
}

function literalAddress(value: string) {
  // Prevent GFM from relinking fragments inside paths and templates.
  return inlineText(value).replace(/\b(?:https?:|www(?=\.))|@/gi, "$&<!---->");
}

function isAddressStart(before: string | undefined, isEmail: boolean) {
  if (!before) return true;
  if (before === "/" || before === "\\") return false;
  // Mailboxes have stricter punctuation boundaries than web addresses.
  return !isEmail || /[\s\p{Ps}\p{Pi}"'<,;:，。！？；：、]/u.test(before);
}

function detailLink(candidate: string, quoted: boolean) {
  const label = addressLabel(candidate, quoted);
  const href = label.replace(/^www\./i, "http://$&");
  const url = URL.parse(href);
  // URL.parse accepts placeholder hosts such as {host} and *.example.org.
  if (!url || !regexes.hostname.test(url.hostname) || /[{}]/.test(label)) {
    return literalAddress(candidate);
  }
  const link = href === label ? "<" + label + ">" : markdownLink(label, href);
  return link + inlineText(candidate.slice(label.length));
}

// Match a whole mailbox before considering www. in its local part or domain.
const mailbox = /[\w+%-][\w.+%'-]{0,63}@(?:[a-z\d-]+\.)+[a-z][a-z\d-]*\b/;
const webAddress = /\b(?:(https?:\/\/)|www\.)[^\s<>"`\\，。！？；：、（）【】《》“”‘’]*/;
const addresses = new RegExp(`(${mailbox.source})|${webAddress.source}`, "gi");

function resourceDetail(value: string) {
  let output = "";
  let start = 0;
  for (const match of value.matchAll(addresses)) {
    const [candidate, email, scheme] = match;
    const before = value[match.index - 1];
    output += inlineText(value.slice(start, match.index));
    if (!scheme && !isAddressStart(before, Boolean(email))) output += literalAddress(candidate);
    else if (email) output += "<" + email + ">";
    else output += detailLink(candidate, before === "'");
    start = match.index + candidate.length;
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
