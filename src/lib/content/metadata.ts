import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import type { SourceEntry } from "./schema.ts";

export function pageResources(entry: SourceEntry) {
  if (entry.collection !== "pages") return;
  const kind = entry.data.template;
  if (kind === "books" || kind === "courses") return { kind, items: entry.data[kind] } as const;
}

function plainText(node: DefaultTreeAdapterTypes.ChildNode): string {
  if ("value" in node) return node.value;
  if (!("childNodes" in node) || ["script", "style", "svg"].includes(node.tagName)) return "";
  const text = node.childNodes.map(plainText).join("");
  return /^(p|h[1-6]|li|br|tr|td|th)$/.test(node.tagName) ? text + " " : text;
}

export function summary(entry: { data: { description?: string }; rendered?: { html?: string } }) {
  if (entry.data.description) return entry.data.description;
  const { childNodes } = parseFragment(entry.rendered?.html ?? "");
  const text = childNodes.map(plainText).join("").replace(/\s+/g, " ").trim();
  const chars = Array.from(text);
  if (chars.length <= 150) return text;
  const prefix = chars.slice(0, 150).join("");
  return prefix.replace(/\s[\w-]*$/, " ") + "…";
}

export function language(entry: { data: { lang?: string; title: string }; body?: string }) {
  return (
    entry.data.lang ??
    (/\p{Script=Han}/u.test(entry.data.title + (entry.body ?? "")) ? "zh-CN" : "en")
  );
}
