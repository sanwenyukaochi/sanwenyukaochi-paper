import { inspectHtml } from "./html.ts";
import { outputPath } from "../../src/lib/routing/paths.ts";
import type { PublicationPlan } from "../build/publication-plan.ts";

export function checkLinks(
  plan: PublicationPlan,
  files: Set<string>,
  read: (file: string) => string,
) {
  const { origin } = plan;
  const errors: string[] = [];
  const ids = new Map<string, Set<string>>();
  const links: { file: string; target: URL }[] = [];
  const details = new Map(plan.details.map((entry) => [outputPath(entry.path), entry]));
  const redirects = new Map(
    Object.entries(plan.aliases).map(([from, to]) => [outputPath(from), new URL(to, origin).href]),
  );
  function addLink(file: string, url?: string) {
    if (!url) return;
    const target = new URL(url, origin + "/" + file);
    if (target.origin === origin) links.push({ file, target });
  }

  function inspectPage(file: string) {
    const detail = details.get(file);
    const expectedLinks = detail?.resourceLinks ?? [];
    const resourceLinks: (string | undefined)[] = [];
    const anchors = new Set<string>();
    ids.set(file, anchors);
    const { canonicals, noindex, refresh } = inspectHtml(
      read(file),
      origin + "/" + file,
      (attrs, tagName) => {
        if (attrs.id) anchors.add(attrs.id);
        if ("data-resource-link" in attrs)
          resourceLinks.push(tagName === "a" ? attrs.href : undefined);
        for (const url of [attrs.href, attrs.src, attrs.poster]) addLink(file, url);
        if (attrs.srcset && !attrs.srcset.includes("data:"))
          for (const source of attrs.srcset.split(","))
            addLink(file, source.trim().split(/\s+/)[0]);
        if (attrs.property === "og:image") addLink(file, attrs.content);
        if ("data-search-form" in attrs && attrs["data-host"] !== new URL(origin).hostname)
          errors.push("Invalid search host: " + file);
      },
    );
    if (
      resourceLinks.length !== expectedLinks.length ||
      resourceLinks.some((url, i) => url !== expectedLinks[i])
    )
      errors.push("Unexpected resource links: " + file);
    const redirect = redirects.get(file);
    if (noindex !== (!plan.production || Boolean(redirect) || file === "404.html"))
      errors.push("Unexpected indexing policy: " + file);
    if (refresh.length !== (redirect ? 1 : 0) || refresh[0] !== redirect)
      errors.push("Unexpected redirect: " + file);
    const expected =
      redirect ?? detail?.canonical ?? new URL("/" + file.replace(/index\.html$/, ""), origin).href;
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
