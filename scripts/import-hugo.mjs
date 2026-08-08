import { createHash } from "node:crypto";
import { access, copyFile, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";

const ROOT = process.cwd();
const BEGIN_REDIRECTS = "# BEGIN HUGO MIGRATION";
const END_REDIRECTS = "# END HUGO MIGRATION";
const PROTECTED_CANONICALS = new Set(["/about/"]);
const OUTPUTS = {
  blog: path.join(ROOT, "src/content/blog/generated"),
  page: path.join(ROOT, "src/content/pages/generated"),
  training: path.join(ROOT, "src/content/trainings/generated"),
  manifest: path.join(ROOT, "src/generated/hugo-routes.json"),
  redirects: path.join(ROOT, "public/_redirects"),
};

function parseArgs(argv) {
  const args = { dryRun: false, source: process.env.HUGO_SOURCE };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--dry-run") args.dryRun = true;
    else if (argv[i] === "--source") args.source = argv[++i];
    else if (argv[i].startsWith("--source=")) args.source = argv[i].slice(9);
    else throw new Error(`Unknown argument: ${argv[i]}`);
  }
  if (!args.source) throw new Error("Hugo source is required. Pass --source <path> or set HUGO_SOURCE.");
  return { ...args, source: path.resolve(args.source) };
}

async function filesBelow(directory, predicate = () => true) {
  const result = [];
  for (const item of await readdir(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, item.name);
    if (item.isDirectory()) result.push(...await filesBelow(absolute, predicate));
    else if (predicate(absolute)) result.push(absolute);
  }
  return result.sort((a, b) => a.localeCompare(b));
}

function slash(value) { return value.replaceAll("\\", "/"); }
function cleanPath(value) {
  const pathname = String(value || "/").trim().split(/[?#]/, 1)[0];
  return `/${pathname.replace(/^\/+|\/+$/g, "")}/`.replace(/^\/\/$/, "/");
}
function routeParams(canonicalPath) {
  const trimmed = canonicalPath.replace(/^\/blog\//, "").replace(/^\/+|\/+$/g, "");
  return trimmed;
}
function parseDocument(source, sourcePath) {
  const match = source.match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n|$)/);
  if (!match) throw new Error(`Missing YAML frontmatter: ${sourcePath}`);
  const data = parseYaml(match[1]) || {};
  return { data, body: source.slice(match[0].length).replaceAll("\r\n", "\n") };
}
function normalizedAliases(value) {
  const values = value == null ? [] : Array.isArray(value) ? value : [value];
  return [...new Set(values.filter(Boolean).map((item) => {
    const alias = String(item).trim();
    return alias.startsWith("/") ? alias : `/${alias}`;
  }))].sort();
}
function array(value) {
  if (value == null) return [];
  return (Array.isArray(value) ? value : [value]).map(String);
}
function excerpt(body) {
  const beforeMore = body.split("<!--more-->", 1)[0];
  const text = beforeMore
    .replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g, " ")
    .replace(/\{\{[<%][\s\S]*?[>%]\}\}/g, " ")
    .replace(/!??\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>|[#>*_`~|]/g, " ")
    .replace(/\s+/g, " ").trim();
  return (text || "Imported article from the original Hugo site.").slice(0, 240);
}
function quoteAttr(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
}
function shortcodeArgs(raw) {
  const attrs = {};
  const positional = [];
  const pattern = /([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+))|"([^"]*)"|'([^']*)'|([^\s]+)/g;
  for (const match of raw.trim().matchAll(pattern)) {
    if (match[1]) attrs[match[1]] = match[2] ?? match[3] ?? match[4] ?? "";
    else positional.push(match[5] ?? match[6] ?? match[7]);
  }
  return { attrs, positional };
}

function buildReferenceResolver(entries) {
  const index = new Map();
  const add = (key, entry) => {
    key = slash(key).replace(/^\/+|\/+$/g, "").replace(/\.md$/i, "").toLowerCase();
    if (!key) return;
    const matches = index.get(key) || [];
    if (!matches.includes(entry)) matches.push(entry);
    index.set(key, matches);
  };
  for (const entry of entries) {
    const relative = entry.sourcePath.replace(/^content\//, "").replace(/\.md$/i, "");
    add(relative, entry);
    add(path.posix.basename(relative), entry);
    add(`/${relative}`, entry);
    add(entry.canonicalPath, entry);
  }
  return (raw, from) => {
    const token = raw.trim().replace(/^['"]|['"]$/g, "");
    const [target, fragment = ""] = token.split("#", 2);
    const key = slash(target).replace(/^\/+/, "").replace(/\.md$/i, "").replace(/\/$/, "").toLowerCase();
    let candidates = index.get(key) || [];
    if (!candidates.length && key.includes("/")) candidates = index.get(path.posix.basename(key)) || [];
    if (candidates.length !== 1) {
      throw new Error(`${candidates.length ? "Ambiguous" : "Unresolved"} relref ${JSON.stringify(token)} in ${from}`);
    }
    return `${candidates[0].canonicalPath}${fragment ? `#${fragment}` : ""}`;
  };
}

function convertActiveSegment(segment, entry, resolveReference) {
  let value = segment;
  value = value.replace(/\{\{[<%]\s*relref\s+([\s\S]*?)\s*[>%]\}\}/g, (_, raw) => resolveReference(raw, entry.sourcePath));
  value = value.replace(/\{\{<\s*box\s+(info|warning|important|tip)\s*>\}\}/gi,
    (_, type) => `<aside class="callout callout-${type.toLowerCase()}" data-callout="${type.toLowerCase()}">\n`);
  value = value.replace(/\{\{<\s*\/box\s*>\}\}/gi, "\n</aside>");
  value = value.replace(/\{\{<\s*figure\s+([\s\S]*?)\s*>\}\}/gi, (_, raw) => {
    const { attrs, positional } = shortcodeArgs(raw);
    const src = attrs.src || positional[0];
    if (!src) throw new Error(`Figure without src in ${entry.sourcePath}`);
    const alt = attrs.alt || attrs.caption || "";
    const dimensions = ["width", "height"].filter((name) => attrs[name]).map((name) => ` ${name}="${quoteAttr(attrs[name])}"`).join("");
    const image = `<img src="${quoteAttr(src)}" alt="${quoteAttr(alt)}"${dimensions} loading="lazy">`;
    const linked = attrs.link ? `<a href="${quoteAttr(attrs.link)}">${image}</a>` : image;
    return `<figure>${linked}${attrs.caption ? `<figcaption>${quoteAttr(attrs.caption)}</figcaption>` : ""}</figure>`;
  });
  value = value.replace(/\{\{<\s*(youtubepl|youtube)\s+([\s\S]*?)\s*>\}\}/gi, (_, type, raw) => {
    const { attrs, positional } = shortcodeArgs(raw);
    const id = attrs.id || positional[0];
    if (!id) throw new Error(`${type} without id in ${entry.sourcePath}`);
    const url = type.toLowerCase() === "youtubepl"
      ? `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(id)}`
      : `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}`;
    return `<div class="media-embed"><iframe src="${url}" title="YouTube video" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>`;
  });
  value = value.replace(/\{\{<\s*audio\s+([\s\S]*?)\s*>\}\}/gi, (_, raw) => {
    const { attrs, positional } = shortcodeArgs(raw);
    const source = attrs.path || attrs.src || positional[0];
    if (!source) throw new Error(`Audio without path in ${entry.sourcePath}`);
    const src = source.startsWith("/") ? source : `/${source}`;
    return `<figure class="audio-player"><audio controls preload="metadata" src="${quoteAttr(src)}"></audio>${attrs.caption ? `<figcaption>${quoteAttr(attrs.caption)}</figcaption>` : ""}</figure>`;
  });
  value = value.replace(/\{\{<\s*x\s+([\s\S]*?)\s*>\}\}/gi, (_, raw) => {
    const { attrs } = shortcodeArgs(raw);
    if (!attrs.user || !attrs.id) throw new Error(`X embed missing user/id in ${entry.sourcePath}`);
    const url = `https://x.com/${encodeURIComponent(attrs.user)}/status/${encodeURIComponent(attrs.id)}`;
    return `[View this post on X (@${attrs.user})](${url})`;
  });
  return value.replaceAll("<!--more-->", "");
}

function convertBody(body, entry, resolveReference) {
  const lines = body.split("\n");
  let fence = null;
  let active = [];
  const output = [];
  const flush = () => {
    if (active.length) {
      const converted = convertActiveSegment(active.join("\n"), entry, resolveReference);
      const unresolved = converted.match(/\{\{[<%]\s*\/?(?:relref|box|figure|youtube|youtubepl|audio|x)\b[^\n]*/i);
      if (unresolved) throw new Error(`Unconverted active Hugo shortcode in ${entry.sourcePath}: ${unresolved[0]}`);
      output.push(...converted.split("\n"));
    }
    active = [];
  };
  for (const line of lines) {
    const marker = line.match(/^\s*(`{3,}|~{3,})/);
    if (!fence && marker) { flush(); fence = marker[1]; output.push(line); }
    else if (fence) {
      output.push(line);
      const trimmed = line.trim();
      if (trimmed.length >= fence.length && [...trimmed].every((character) => character === fence[0])) fence = null;
    }
    else active.push(line);
  }
  flush();
  const result = output.join("\n").replace(/^\s+/, "").replace(/\s+$/, "") + "\n";
  return result;
}

function outputFrontmatter(entry) {
  const source = entry.data;
  const common = {
    title: String(source.title || path.basename(entry.sourcePath, ".md")),
    description: String(source.description || excerpt(entry.originalBody)),
    author: String(source.author || "Siva"),
    date: source.date || "1970-01-01T00:00:00.000Z",
    draft: Boolean(source.draft),
    toc: source.toc !== false,
    tags: array(source.tags),
    categories: array(source.categories),
    canonicalPath: entry.canonicalPath,
    aliases: entry.aliases,
    layout: String(source.layout || (entry.kind === "blog" ? "post" : entry.kind)),
  };
  const image = array(source.images)[0] || source.image;
  if (image) common.image = String(image);
  // Page-specific structured data is retained for Astro-native layout components.
  for (const key of ["books", "courses", "profile"]) if (source[key] != null) common[key] = source[key];
  return common;
}

async function readEntries(source) {
  const definitions = [
    ["blog", path.join(source, "content/blog")],
    ["page", path.join(source, "content/pages")],
    ["training", path.join(source, "content/trainings")],
  ];
  const entries = [];
  for (const [kind, directory] of definitions) {
    for (const filename of await filesBelow(directory, (file) => file.endsWith(".md"))) {
      const sourcePath = slash(path.relative(source, filename));
      const parsed = parseDocument(await readFile(filename, "utf8"), sourcePath);
      const basename = path.basename(filename, ".md");
      const fallback = kind === "blog" ? `/blog/${basename.replace(/^\d{4}-\d{2}-\d{2}-/, "")}/`
        : kind === "training" ? `/trainings/${basename}/` : `/${basename}/`;
      entries.push({
        kind, sourcePath, data: parsed.data, originalBody: parsed.body,
        canonicalPath: parsed.data.url == null ? cleanPath(fallback) : String(parsed.data.url).trim(),
        aliases: normalizedAliases(parsed.data.aliases),
      });
    }
  }
  return entries;
}

function validateRoutes(entries) {
  const canonicals = new Map();
  for (const entry of entries) {
    if (!entry.canonicalPath.startsWith("/")) throw new Error(`Canonical path must be root-relative: ${entry.sourcePath}`);
    const key = cleanPath(entry.canonicalPath);
    const previous = canonicals.get(key);
    if (previous) throw new Error(`Canonical route collision: ${entry.canonicalPath} (${previous.sourcePath}, ${entry.sourcePath})`);
    canonicals.set(key, entry);
  }
  for (const entry of entries.filter((item) => !item.data.draft)) {
    for (const alias of entry.aliases) {
      const key = cleanPath(alias);
      const owner = canonicals.get(key);
      if (owner && owner !== entry) throw new Error(`Alias ${alias} from ${entry.sourcePath} shadows canonical ${owner.sourcePath}`);
      if (PROTECTED_CANONICALS.has(key)) throw new Error(`Alias ${alias} from ${entry.sourcePath} shadows a native route`);
    }
  }
}

async function digest(filename) {
  return createHash("sha256").update(await readFile(filename)).digest("hex");
}
async function planAssets(source) {
  const mappings = [];
  const rawDirectory = path.join(source, "static/raw-images");
  const rawFiles = await filesBelow(rawDirectory);
  // The target image task deterministically regenerates these two WebP variants.
  // Leaving those outputs under its ownership keeps imports repeatable after builds.
  const derivedWebps = new Set(rawFiles
    .filter((filename) => [".jpg", ".jpeg", ".png"].includes(path.extname(filename).toLowerCase()))
    .map((filename) => {
      const relative = path.relative(rawDirectory, filename);
      const parsed = path.parse(relative);
      return slash(path.join(parsed.dir, `${parsed.name.replace(/\.md$/i, "")}.webp`)).toLowerCase();
    }));
  for (const name of ["images", "preview-images", "raw-images"]) {
    const from = path.join(source, "static", name);
    for (const filename of await filesBelow(from)) {
      const relative = path.relative(from, filename);
      if ((name === "images" || name === "preview-images") && derivedWebps.has(slash(relative).toLowerCase())) continue;
      mappings.push([filename, path.join(ROOT, "public", name, relative)]);
    }
  }
  const audio = path.join(source, "assets/audio");
  try {
    for (const filename of await filesBelow(audio)) mappings.push([filename, path.join(ROOT, "public/audio", path.relative(audio, filename))]);
  } catch (error) { if (error.code !== "ENOENT") throw error; }
  for (const [from, to] of mappings) {
    try {
      await access(to);
      if (await digest(from) !== await digest(to)) throw new Error(`Asset collision with different bytes: ${path.relative(ROOT, to)}`);
    } catch (error) { if (error.code !== "ENOENT") throw error; }
  }
  return mappings;
}

async function redirectFile(entries) {
  let existing = "";
  try { existing = await readFile(OUTPUTS.redirects, "utf8"); } catch (error) { if (error.code !== "ENOENT") throw error; }
  const managedPattern = new RegExp(`(?:^|\\n)${BEGIN_REDIRECTS}[\\s\\S]*?${END_REDIRECTS}(?:\\n|$)`, "m");
  const unmanaged = existing.replace(managedPattern, "\n").trimEnd();
  const redirects = entries.filter((entry) => !entry.data.draft).flatMap((entry) =>
    entry.aliases.filter((alias) => cleanPath(alias) !== cleanPath(entry.canonicalPath)).map((alias) => `${alias}  ${entry.canonicalPath}  301!`));
  const block = [BEGIN_REDIRECTS, ...[...new Set(redirects)].sort(), END_REDIRECTS].join("\n");
  return `${unmanaged ? `${unmanaged}\n\n` : ""}${block}\n`;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  await access(path.join(options.source, "content"));
  const entries = await readEntries(options.source);
  validateRoutes(entries);
  const resolveReference = buildReferenceResolver(entries);
  const seenIds = new Set();
  for (const entry of entries) {
    entry.body = convertBody(entry.originalBody, entry, resolveReference);
    const basename = path.basename(entry.sourcePath, ".md");
    const bucket = entry.kind === "blog" ? (entry.data.draft ? "draft" : "release") : "";
    entry.entryId = slash(path.join("generated", bucket, basename)).replace(/\/$/, "");
    if (seenIds.has(`${entry.kind}:${entry.entryId}`)) throw new Error(`Generated entry ID collision: ${entry.kind}:${entry.entryId}`);
    seenIds.add(`${entry.kind}:${entry.entryId}`);
  }
  const assets = await planAssets(options.source);
  const manifest = entries.map((entry) => ({
    kind: entry.kind,
    entryId: entry.entryId,
    canonicalPath: entry.canonicalPath,
    routeParams: routeParams(entry.canonicalPath),
    aliases: entry.aliases,
    draft: Boolean(entry.data.draft),
    sourcePath: entry.sourcePath,
  })).sort((a, b) => a.canonicalPath.localeCompare(b.canonicalPath));
  const redirects = await redirectFile(entries);

  const counts = Object.fromEntries(["blog", "page", "training"].map((kind) => [kind, entries.filter((entry) => entry.kind === kind).length]));
  console.log(`Hugo migration ${options.dryRun ? "dry run" : "write"}: ${counts.blog} blogs, ${counts.page} pages, ${counts.training} trainings, ${assets.length} assets, ${manifest.filter((item) => item.draft).length} drafts.`);
  if (options.dryRun) return;

  for (const directory of [OUTPUTS.blog, OUTPUTS.page, OUTPUTS.training, path.dirname(OUTPUTS.manifest)]) await mkdir(directory, { recursive: true });
  for (const entry of entries) {
    const directory = entry.kind === "blog" ? path.join(OUTPUTS.blog, entry.data.draft ? "draft" : "release") : OUTPUTS[entry.kind];
    await mkdir(directory, { recursive: true });
    const frontmatter = stringifyYaml(outputFrontmatter(entry), { lineWidth: 0 }).trimEnd();
    await writeFile(path.join(directory, `${path.basename(entry.sourcePath, ".md")}.md`), `---\n${frontmatter}\n---\n\n${entry.body}`, "utf8");
  }
  await mkdir(path.dirname(OUTPUTS.manifest), { recursive: true });
  await writeFile(OUTPUTS.manifest, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  await mkdir(path.dirname(OUTPUTS.redirects), { recursive: true });
  await writeFile(OUTPUTS.redirects, redirects, "utf8");
  for (const [from, to] of assets) {
    try { await access(to); } catch (error) {
      if (error.code !== "ENOENT") throw error;
      await mkdir(path.dirname(to), { recursive: true });
      await copyFile(from, to);
    }
  }
}

main().catch((error) => { console.error(`Hugo migration failed: ${error.message}`); process.exitCode = 1; });
