import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import type { Entry } from "./content";

function plainText(node: DefaultTreeAdapterTypes.ChildNode): string {
  if ("value" in node) return node.value;
  if (!("childNodes" in node) || ["script", "style", "svg"].includes(node.tagName)) return "";
  const text = node.childNodes.map(plainText).join("");
  return /^(p|h[1-6]|li|br|tr|td|th)$/.test(node.tagName) ? text + " " : text;
}

export function summary(entry: Entry) {
  if (entry.data.description) return entry.data.description;
  const { childNodes } = parseFragment(entry.rendered?.html ?? "");
  const text = childNodes.map(plainText).join("").replace(/\s+/g, " ").trim();
  const chars = Array.from(text);
  if (chars.length <= 150) return text;
  const prefix = chars.slice(0, 150).join("");
  return prefix.replace(/\s[\w-]*$/, " ") + "…";
}
