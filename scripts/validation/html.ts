import { parse, type DefaultTreeAdapterTypes } from "parse5";

export function inspectHtml(
  html: string,
  url: string,
  inspectAttributes?: (attrs: Record<string, string>, tagName: string) => void,
) {
  const canonicals: string[] = [];
  const refresh: string[] = [];
  let noindex = false;

  function visit(node: DefaultTreeAdapterTypes.Node) {
    if ("attrs" in node) {
      const attrs = Object.fromEntries(node.attrs.map(({ name, value }) => [name, value]));
      inspectAttributes?.(attrs, node.tagName);
      if (node.tagName === "link" && attrs.rel?.toLowerCase().split(/\s+/).includes("canonical"))
        canonicals.push(attrs.href);
      if (node.tagName === "meta") {
        if (attrs.name?.toLowerCase() === "robots") {
          const rules = attrs.content
            ?.toLowerCase()
            .split(",")
            .map((rule) => rule.trim());
          if (rules?.includes("noindex") || rules?.includes("none")) noindex = true;
        }
        if (attrs["http-equiv"]?.toLowerCase() === "refresh") {
          const target = attrs.content?.match(/^\s*0\s*;\s*url\s*=\s*(["']?)(.+?)\1\s*$/i);
          if (!target) throw Error("Unexpected redirect: " + url);
          refresh.push(new URL(target[2], url).href);
        }
      }
    }
    if ("childNodes" in node) node.childNodes.forEach(visit);
  }
  visit(parse(html));
  return { canonicals, noindex, refresh };
}
