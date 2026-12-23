import { parse, type DefaultTreeAdapterTypes } from "parse5";
import { outputPath } from "../src/lib/paths.ts";
import type { PublicationPlan } from "./publication-plan.ts";

export function checkLinks(
  plan: PublicationPlan,
  files: Set<string>,
  read: (file: string) => string,
) {
  const { origin } = plan;
  const errors: string[] = [];
  const ids = new Map<string, Set<string>>();
  const links: { file: string; target: URL }[] = [];
  const canonical = new Map(plan.details.map((d) => [outputPath(d.path), d.canonical]));
  const redirects = new Map(
    Object.entries(plan.aliases).map(([from, to]) => [outputPath(from), new URL(to, origin).href]),
  );
  function addLink(file: string, url?: string) {
    if (!url) return;
    const target = new URL(url, origin + "/" + file);
    if (target.origin === origin) links.push({ file, target });
  }

  function inspectPage(file: string) {
    const anchors = new Set<string>();
    ids.set(file, anchors);
    const refresh: string[] = [];
    const canonicals: string[] = [];
    let noindex = false;
    function visit(node: DefaultTreeAdapterTypes.Node) {
      if ("attrs" in node) {
        const attrs = Object.fromEntries(node.attrs.map(({ name, value }) => [name, value]));
        if (attrs.id) anchors.add(attrs.id);
        for (const url of [attrs.href, attrs.src, attrs.poster]) addLink(file, url);
        if (attrs.name === "robots" && /\bnoindex\b/i.test(attrs.content)) noindex = true;
        if (attrs.srcset && !attrs.srcset.includes("data:"))
          for (const source of attrs.srcset.split(","))
            addLink(file, source.trim().split(/\s+/)[0]);
        if (attrs.property === "og:image") addLink(file, attrs.content);
        if (attrs.rel === "canonical") canonicals.push(attrs.href);
        if (attrs["http-equiv"]?.toLowerCase() === "refresh")
          refresh.push(new URL(attrs.content.replace(/^0;\s*url=/i, ""), origin + "/" + file).href);
        if ("data-search-form" in attrs && attrs["data-host"] !== new URL(origin).hostname)
          errors.push("Invalid search host: " + file);
      }
      if ("childNodes" in node) node.childNodes.forEach(visit);
    }
    visit(parse(read(file)));
    const redirect = redirects.get(file);
    if (noindex !== (!plan.production || Boolean(redirect) || file === "404.html"))
      errors.push("Unexpected indexing policy: " + file);
    if (refresh.length !== (redirect ? 1 : 0) || refresh[0] !== redirect)
      errors.push("Unexpected redirect: " + file);
    const expected =
      redirect ??
      canonical.get(file) ??
      new URL("/" + file.replace(/index\.html$/, ""), origin).href;
    if (canonicals.length !== 1 || canonicals[0] !== expected)
      errors.push("Unexpected canonical: " + file + " (expected " + expected + ")");
  }
  for (const file of files) {
    if (/(^|\/)(draft|raw-images|generated|\.astro)\//i.test(file))
      errors.push("Private resource: " + file);
    if (file.endsWith(".html")) inspectPage(file);
    if (file.endsWith(".webmanifest")) {
      const manifest = JSON.parse(read(file));
      addLink(file, manifest.start_url);
      for (const icon of manifest.icons ?? []) addLink(file, icon.src);
    }
  }
  for (const { file, target } of links) {
    const dest = outputPath(target.pathname);
    if (!files.has(dest)) errors.push(file + " → " + dest);
    const anchors = ids.get(dest);
    if (target.hash && anchors && !anchors.has(decodeURIComponent(target.hash.slice(1))))
      errors.push(file + " → " + dest + target.hash);
  }
  if (errors.length) throw Error([...new Set(errors)].join("\n"));
  return links.length;
}
