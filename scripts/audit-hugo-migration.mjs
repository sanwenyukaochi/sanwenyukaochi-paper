import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join, relative, resolve, sep } from "node:path";
import process from "node:process";
import YAML from "yaml";

const EXPECTED = Object.freeze({ blog: 148, page: 15, training: 2, drafts: 3 });
const MANIFEST_PATH = "src/generated/hugo-routes.json";
const REDIRECTS_PATH = "public/_redirects";
const REDIRECT_BEGIN = "# BEGIN HUGO MIGRATION";
const REDIRECT_END = "# END HUGO MIGRATION";
const COLLECTION_DIR = Object.freeze({
  blog: "src/content/blog",
  page: "src/content/pages",
  training: "src/content/trainings",
});

const errors = [];
const warnings = [];

function fail(message) {
  errors.push(message);
}

function usage() {
  return `Usage: node scripts/audit-hugo-migration.mjs --source <hugo-project>

Source selection, in priority order:
  --source <path>       Hugo source project
  HUGO_SOURCE           Environment variable fallback

The command is read-only and exits nonzero when migration parity checks fail.`;
}

function parseArguments(argv) {
  let source;
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--help" || argument === "-h") return { help: true };
    if (argument === "--source") {
      source = argv[index + 1];
      if (!source || source.startsWith("--")) throw new Error("--source requires a path");
      index += 1;
      continue;
    }
    if (argument.startsWith("--source=")) {
      source = argument.slice("--source=".length);
      if (!source) throw new Error("--source requires a path");
      continue;
    }
    throw new Error(`unknown argument: ${argument}`);
  }
  source ||= process.env.HUGO_SOURCE;
  if (!source) throw new Error("Hugo source is required; pass --source <path> or set HUGO_SOURCE");
  return { help: false, source: resolve(source) };
}

function toPosix(path) {
  return path.split(sep).join("/");
}

function normalizeSourcePath(path, sourceRoot) {
  const absolute = resolve(sourceRoot, path);
  const withinSource = relative(sourceRoot, absolute);
  const normalized = toPosix(withinSource.startsWith("..") ? path : withinSource);
  return normalized.replace(/^\.\//, "");
}

function comparableRoute(path) {
  if (typeof path !== "string" || !path.trim()) return "";
  const withoutOrigin = path.trim().replace(/^https?:\/\/[^/]+/i, "");
  const pathname = withoutOrigin.split(/[?#]/, 1)[0].replace(/\\/g, "/");
  return `/${pathname.replace(/^\/+|\/+$/g, "")}${pathname === "/" ? "" : "/"}`;
}

function walkFiles(directory, predicate = () => true) {
  if (!existsSync(directory)) return [];
  const output = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) output.push(...walkFiles(path, predicate));
    else if (entry.isFile() && predicate(path)) output.push(path);
  }
  return output.sort((left, right) => left.localeCompare(right));
}

function parseMarkdown(path) {
  const raw = readFileSync(path, "utf8").replace(/^\uFEFF/, "");
  const match = raw.match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n|$)/);
  if (!match) return { data: {}, body: raw, raw, bodyLineOffset: 0 };
  try {
    return { data: YAML.parse(match[1]) ?? {}, body: raw.slice(match[0].length), raw, bodyLineOffset: match[0].split(/\r?\n/).length - 1 };
  } catch (error) {
    fail(`invalid YAML frontmatter in ${path}: ${error.message}`);
    return { data: {}, body: raw.slice(match[0].length), raw, bodyLineOffset: match[0].split(/\r?\n/).length - 1 };
  }
}

function maskFencedCode(markdown) {
  const lines = markdown.split(/\r?\n/);
  let fence = null;
  return lines.map((line) => {
    const marker = line.match(/^\s*(`{3,}|~{3,})/);
    if (!fence && marker) {
      fence = { character: marker[1][0], length: marker[1].length };
      return "";
    }
    if (fence && new RegExp(`^\\s*${fence.character}{${fence.length},}\\s*$`).test(line)) {
      fence = null;
      return "";
    }
    return fence ? "" : line;
  }).join("\n");
}

function sourceInventory(sourceRoot) {
  const sections = { blog: "blog", page: "pages", training: "trainings" };
  const entries = [];
  for (const [kind, directory] of Object.entries(sections)) {
    const root = join(sourceRoot, "content", directory);
    if (!existsSync(root)) {
      fail(`source section is missing: ${root}`);
      continue;
    }
    for (const path of walkFiles(root, (file) => [".md", ".markdown"].includes(extname(file).toLowerCase()))) {
      const parsed = parseMarkdown(path);
      entries.push({
        kind,
        path,
        sourcePath: normalizeSourcePath(path, sourceRoot),
        draft: parsed.data.draft === true,
        canonicalPath: typeof parsed.data.url === "string" ? parsed.data.url : null,
        aliases: Array.isArray(parsed.data.aliases) ? parsed.data.aliases : [],
        parsed,
      });
    }
  }
  return entries;
}

function loadManifest(workspace) {
  const path = join(workspace, MANIFEST_PATH);
  if (!existsSync(path)) {
    fail(`route manifest is missing: ${MANIFEST_PATH}; run the Hugo importer first`);
    return { path, records: [] };
  }
  try {
    const value = JSON.parse(readFileSync(path, "utf8"));
    const records = Array.isArray(value) ? value : value.routes;
    if (!Array.isArray(records)) {
      fail(`${MANIFEST_PATH} must be an array or an object with a routes array`);
      return { path, records: [] };
    }
    return { path, records };
  } catch (error) {
    fail(`cannot parse ${MANIFEST_PATH}: ${error.message}`);
    return { path, records: [] };
  }
}

function validateInventory(sourceEntries, records, sourceRoot) {
  for (const kind of ["blog", "page", "training"]) {
    const actual = sourceEntries.filter((entry) => entry.kind === kind).length;
    if (actual !== EXPECTED[kind]) fail(`source ${kind} inventory is ${actual}; expected ${EXPECTED[kind]}`);
  }
  const drafts = sourceEntries.filter((entry) => entry.draft).length;
  if (drafts !== EXPECTED.drafts) fail(`source draft inventory is ${drafts}; expected ${EXPECTED.drafts}`);

  const sourceByKey = new Map(sourceEntries.map((entry) => [`${entry.kind}:${entry.sourcePath}`, entry]));
  const recordsByKey = new Map();
  for (const [index, record] of records.entries()) {
    const label = `manifest record ${index + 1}`;
    if (!record || typeof record !== "object") {
      fail(`${label} is not an object`);
      continue;
    }
    if (!Object.hasOwn(COLLECTION_DIR, record.kind)) fail(`${label} has invalid kind ${JSON.stringify(record.kind)}`);
    if (typeof record.sourcePath !== "string" || !record.sourcePath) {
      fail(`${label} has no sourcePath`);
      continue;
    }
    const sourcePath = normalizeSourcePath(record.sourcePath, sourceRoot);
    const key = `${record.kind}:${sourcePath}`;
    if (recordsByKey.has(key)) fail(`source entry is represented more than once: ${sourcePath}`);
    recordsByKey.set(key, record);
    const source = sourceByKey.get(key);
    if (!source) fail(`${label} references an unknown ${record.kind} source: ${sourcePath}`);
    else {
      if (Boolean(record.draft) !== source.draft) fail(`draft state changed for ${sourcePath}: source=${source.draft}, manifest=${Boolean(record.draft)}`);
      if (source.canonicalPath !== null && record.canonicalPath !== source.canonicalPath) {
        fail(`explicit canonical URL changed for ${sourcePath}: expected ${JSON.stringify(source.canonicalPath)}, got ${JSON.stringify(record.canonicalPath)}`);
      }
      const expectedAliases = source.aliases.map(comparableRoute).filter(Boolean);
      const actualAliases = Array.isArray(record.aliases) ? record.aliases.map(comparableRoute).filter(Boolean) : [];
      for (const alias of expectedAliases) {
        if (!actualAliases.includes(alias)) fail(`source alias ${alias} is missing from manifest record ${sourcePath}`);
      }
    }
  }
  for (const [key, entry] of sourceByKey) {
    if (!recordsByKey.has(key)) fail(`source ${entry.kind} is not represented in the route manifest: ${entry.sourcePath}`);
  }
}

function resolveEntryFile(workspace, record) {
  const base = COLLECTION_DIR[record.kind];
  if (!base || typeof record.entryId !== "string" || !record.entryId) return null;
  let id = record.entryId.replace(/\\/g, "/").replace(/^\/+/, "");
  if (id.startsWith(`${record.kind}/`)) id = id.slice(record.kind.length + 1);
  if (record.kind === "page" && id.startsWith("pages/")) id = id.slice(6);
  if (record.kind === "training" && id.startsWith("trainings/")) id = id.slice(10);
  if (record.kind === "blog" && id.startsWith("blog/")) id = id.slice(5);
  const candidates = [id];
  if (!extname(id)) candidates.push(`${id}.md`, `${id}.mdx`, `${id}.markdown`);
  for (const candidate of candidates) {
    const path = resolve(workspace, base, candidate);
    const relativeToBase = relative(resolve(workspace, base), path);
    if (!relativeToBase.startsWith("..") && existsSync(path) && statSync(path).isFile()) return path;
  }
  return null;
}

function validateGeneratedContent(workspace, records) {
  const entryFiles = new Map();
  for (const record of records) {
    if (typeof record.entryId !== "string" || !record.entryId) {
      fail(`manifest record ${record.sourcePath ?? "<unknown>"} has no entryId`);
      continue;
    }
    const path = resolveEntryFile(workspace, record);
    if (!path) {
      fail(`generated ${record.kind} entry does not exist for ${record.sourcePath}: entryId=${record.entryId}`);
      continue;
    }
    if (entryFiles.has(path)) fail(`generated entry is claimed by multiple manifest records: ${toPosix(relative(workspace, path))}`);
    entryFiles.set(path, record);
    const { body, data, bodyLineOffset } = parseMarkdown(path);
    if (data.canonicalPath !== record.canonicalPath) {
      fail(`generated canonicalPath differs from manifest for ${record.sourcePath}: expected ${JSON.stringify(record.canonicalPath)}, got ${JSON.stringify(data.canonicalPath)}`);
    }
    if (Boolean(data.draft) !== Boolean(record.draft)) {
      fail(`generated draft state differs from manifest for ${record.sourcePath}: expected ${Boolean(record.draft)}, got ${Boolean(data.draft)}`);
    }
    const manifestAliases = (record.aliases ?? []).map(comparableRoute).filter(Boolean).sort();
    const generatedAliases = (Array.isArray(data.aliases) ? data.aliases : []).map(comparableRoute).filter(Boolean).sort();
    if (JSON.stringify(manifestAliases) !== JSON.stringify(generatedAliases)) {
      fail(`generated aliases differ from manifest for ${record.sourcePath}`);
    }
    const active = maskFencedCode(body);
    const shortcode = active.match(/{{\s*[<%][\s\S]*?[>%]\s*}}/);
    if (shortcode) {
      const line = bodyLineOffset + active.slice(0, shortcode.index).split("\n").length;
      fail(`active Hugo directive remains in ${toPosix(relative(workspace, path))}:${line}: ${shortcode[0].slice(0, 100)}`);
    }
    if (active.includes("<!--more-->")) fail(`<!--more--> remains in generated entry ${toPosix(relative(workspace, path))}`);
    validateAssets(workspace, path, body, data);
  }
  return entryFiles;
}

function localMediaReferences(markdown, data) {
  const references = new Set();
  const add = (value) => {
    if (typeof value !== "string") return;
    const cleaned = value.trim().replace(/^['"]|['"]$/g, "");
    if (!cleaned || /^(?:https?:|data:|mailto:|tel:|#|\/\/)/i.test(cleaned)) return;
    if (/\.(?:avif|gif|jpe?g|png|svg|webp|mp3|m4a|ogg|wav)(?:[?#].*)?$/i.test(cleaned)) references.add(cleaned);
  };
  const visitFrontmatter = (value, key = "") => {
    if (typeof value === "string") {
      if (/^(?:image|images|src|poster|cover|thumbnail|audio)$/i.test(key)) add(value);
      return;
    }
    if (Array.isArray(value)) return value.forEach((item) => visitFrontmatter(item, key));
    if (value && typeof value === "object") {
      for (const [childKey, child] of Object.entries(value)) visitFrontmatter(child, childKey);
    }
  };
  visitFrontmatter(data);
  const active = maskFencedCode(markdown);
  for (const match of active.matchAll(/!\[[^\]]*]\((?:<([^>]+)>|([^\s)]+))(?:\s+["'][^"']*["'])?\)/g)) add(match[1] ?? match[2]);
  for (const match of active.matchAll(/<(?:img|audio|source|video)\b[^>]*?\b(?:src|poster)\s*=\s*["']([^"']+)["']/gi)) add(match[1]);
  return [...references];
}

function validateAssets(workspace, entryPath, body, data) {
  for (const reference of localMediaReferences(body, data)) {
    let pathname = reference.split(/[?#]/, 1)[0];
    try { pathname = decodeURIComponent(pathname); } catch { /* The literal path is still useful. */ }
    const publicPath = resolve(workspace, "public", pathname.replace(/^\/+/, ""));
    const withinPublic = relative(resolve(workspace, "public"), publicPath);
    if (withinPublic.startsWith("..") || !existsSync(publicPath)) {
      fail(`missing local media ${reference} referenced by ${toPosix(relative(workspace, entryPath))}`);
    }
  }
}

function staticPageRoutes(workspace) {
  const pagesRoot = resolve(workspace, "src/pages");
  const routes = new Map();
  for (const path of walkFiles(pagesRoot, (file) => [".astro", ".md", ".mdx", ".ts", ".js"].includes(extname(file)))) {
    const name = toPosix(relative(pagesRoot, path));
    if (name.split("/").some((part) => part.startsWith("["))) continue;
    const withoutExtension = name.slice(0, -extname(name).length);
    if (["404", "rss.xml", "robots.txt"].includes(withoutExtension)) continue;
    const route = comparableRoute(withoutExtension.replace(/(^|\/)index$/, "$1"));
    const owners = routes.get(route) ?? [];
    owners.push(name);
    routes.set(route, owners);
  }
  return routes;
}

function validateRoutes(workspace, records) {
  const canonicalOwners = new Map();
  const staticRoutes = staticPageRoutes(workspace);
  for (const record of records) {
    const route = comparableRoute(record.canonicalPath);
    if (!route || typeof record.canonicalPath !== "string" || !record.canonicalPath.startsWith("/")) {
      fail(`invalid canonicalPath for ${record.sourcePath}: ${JSON.stringify(record.canonicalPath)}`);
      continue;
    }
    const owners = canonicalOwners.get(route) ?? [];
    owners.push(record);
    canonicalOwners.set(route, owners);
    const expectedParams = route.replace(/^\/blog\//, "").replace(/^\//, "").replace(/\/$/, "");
    if (typeof record.routeParams !== "string" || record.routeParams.replace(/^\/+|\/+$/g, "") !== expectedParams) {
      fail(`routeParams mismatch for ${record.sourcePath}: expected ${JSON.stringify(expectedParams)}, got ${JSON.stringify(record.routeParams)}`);
    }
  }
  for (const [route, owners] of canonicalOwners) {
    if (owners.length > 1) fail(`canonical route ${route} has ${owners.length} manifest owners: ${owners.map((record) => record.sourcePath).join(", ")}`);
  }
  for (const [route, owners] of staticRoutes) {
    if (owners.length > 1) fail(`native route ${route} has multiple owners: ${owners.join(", ")}`);
  }

  const dynamicFiles = walkFiles(resolve(workspace, "src/pages"), (file) => extname(file) === ".astro" && toPosix(relative(resolve(workspace, "src/pages"), file)).includes("["));
  const blogCatchall = dynamicFiles.filter((file) => /^blog\/\[\.\.\.[^/]+]\.astro$/.test(toPosix(relative(resolve(workspace, "src/pages"), file))));
  const rootCatchall = dynamicFiles.filter((file) => /^\[\.\.\.[^/]+]\.astro$/.test(toPosix(relative(resolve(workspace, "src/pages"), file))));
  const needsBlog = records.some((record) => !record.draft && comparableRoute(record.canonicalPath).startsWith("/blog/") && !staticRoutes.has(comparableRoute(record.canonicalPath)));
  const needsRoot = records.some((record) => !record.draft && !comparableRoute(record.canonicalPath).startsWith("/blog/") && !staticRoutes.has(comparableRoute(record.canonicalPath)));
  if (needsBlog && blogCatchall.length !== 1) fail(`published /blog/* manifest routes need exactly one blog catch-all owner; found ${blogCatchall.length}`);
  if (needsRoot && rootCatchall.length !== 1) fail(`published root manifest routes need exactly one root catch-all owner; found ${rootCatchall.length}`);

  return { canonicalOwners, staticRoutes };
}

function parseManagedRedirects(workspace) {
  const path = resolve(workspace, REDIRECTS_PATH);
  if (!existsSync(path)) {
    fail(`${REDIRECTS_PATH} is missing`);
    return null;
  }
  if (!statSync(path).isFile()) {
    fail(`${REDIRECTS_PATH} must be a file, but it is currently a directory`);
    return null;
  }
  const text = readFileSync(path, "utf8");
  const beginCount = text.split(REDIRECT_BEGIN).length - 1;
  const endCount = text.split(REDIRECT_END).length - 1;
  if (beginCount !== 1 || endCount !== 1) {
    fail(`${REDIRECTS_PATH} must contain exactly one ${REDIRECT_BEGIN}/${REDIRECT_END} block`);
    return null;
  }
  const begin = text.indexOf(REDIRECT_BEGIN);
  const end = text.indexOf(REDIRECT_END, begin + REDIRECT_BEGIN.length);
  if (end < begin) {
    fail(`${REDIRECTS_PATH} migration block markers are reversed`);
    return null;
  }
  const lines = text.slice(begin + REDIRECT_BEGIN.length, end).split(/\r?\n/);
  const redirects = [];
  for (const [index, line] of lines.entries()) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const fields = trimmed.split(/\s+/);
    if (fields.length < 2) {
      fail(`invalid managed redirect at ${REDIRECTS_PATH}:${index + 2}: ${line}`);
      continue;
    }
    redirects.push({ from: comparableRoute(fields[0]), to: comparableRoute(fields[1]), status: fields[2] });
  }
  return redirects;
}

function validateRedirects(workspace, records, canonicalOwners, staticRoutes) {
  const redirects = parseManagedRedirects(workspace);
  if (!redirects) return;
  const bySource = new Map();
  for (const redirect of redirects) {
    if (!redirect.from || !redirect.to) fail(`managed redirect has an invalid source or destination: ${JSON.stringify(redirect)}`);
    if (bySource.has(redirect.from)) fail(`managed redirect source is duplicated: ${redirect.from}`);
    bySource.set(redirect.from, redirect);
    if (canonicalOwners.has(redirect.from)) fail(`redirect alias ${redirect.from} shadows a canonical route`);
    if (staticRoutes.has(redirect.from)) fail(`redirect alias ${redirect.from} shadows native route owner(s): ${staticRoutes.get(redirect.from).join(", ")}`);
  }
  const expected = new Map();
  for (const record of records) {
    if (record.draft) {
      for (const alias of record.aliases ?? []) {
        if (bySource.has(comparableRoute(alias))) fail(`draft alias must not be public: ${alias} (${record.sourcePath})`);
      }
      continue;
    }
    for (const alias of record.aliases ?? []) expected.set(comparableRoute(alias), comparableRoute(record.canonicalPath));
  }
  for (const [alias, destination] of expected) {
    const redirect = bySource.get(alias);
    if (!redirect) fail(`published alias has no managed redirect: ${alias} -> ${destination}`);
    else if (redirect.to !== destination) fail(`redirect destination mismatch for ${alias}: expected ${destination}, got ${redirect.to}`);
  }
  for (const [alias, redirect] of bySource) {
    if (!expected.has(alias)) fail(`unexpected redirect in managed migration block: ${alias} -> ${redirect.to}`);
  }
}

function orderedIndexTokens(body) {
  const active = maskFencedCode(body);
  const tokens = [];
  for (const line of active.split("\n")) {
    const heading = line.match(/^\s*#{1,6}\s+(.+?)\s*#*\s*$/);
    if (heading) tokens.push(`heading:${heading[1].replace(/\s+/g, " ").trim()}`);
    for (const match of line.matchAll(/(?<!!)\[([^\]]+)]\(([^)]+)\)/g)) {
      tokens.push(`link:${match[1].replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim()}`);
    }
  }
  return tokens;
}

function validateCuratedIndexes(sourceEntries, entryFiles) {
  for (const [path, record] of entryFiles) {
    if (record.kind !== "page" || !/(?:^|\/)(?:tutorials|[^/]+-tutorials)\.md$/i.test(record.sourcePath)) continue;
    const source = sourceEntries.find((entry) => entry.kind === record.kind && entry.sourcePath === record.sourcePath);
    if (!source) continue;
    const expected = orderedIndexTokens(source.parsed.body);
    const actual = orderedIndexTokens(parseMarkdown(path).body);
    if (expected.length !== actual.length) {
      fail(`curated index order cannot be verified for ${record.sourcePath}: expected ${expected.length} headings/links, generated ${actual.length}`);
      continue;
    }
    const difference = expected.findIndex((token, index) => token !== actual[index]);
    if (difference >= 0) fail(`curated index order changed in ${record.sourcePath} at item ${difference + 1}: expected ${JSON.stringify(expected[difference])}, got ${JSON.stringify(actual[difference])}`);
  }
}

function validateMetadataInputs(workspace) {
  const rssPath = resolve(workspace, "src/pages/rss.xml.ts");
  if (!existsSync(rssPath)) fail("RSS route is missing: src/pages/rss.xml.ts");
  else {
    const rss = readFileSync(rssPath, "utf8");
    if (!/getPublishedPosts/.test(rss)) fail("RSS must use the published-post filter so drafts stay excluded");
    if (!/(?:postUrl|canonicalPath)/.test(rss)) fail("RSS does not consume canonical route inputs (postUrl/canonicalPath)");
  }
  const layoutFiles = walkFiles(resolve(workspace, "src/layouts"), (file) => extname(file) === ".astro");
  if (!layoutFiles.some((file) => /rel=["']canonical["']/.test(readFileSync(file, "utf8")))) fail("no Astro layout emits a canonical link tag");
}

function printReport(sourceRoot, sourceEntries, records) {
  const counts = Object.fromEntries(["blog", "page", "training"].map((kind) => [kind, sourceEntries.filter((entry) => entry.kind === kind).length]));
  console.log(`Hugo source: ${sourceRoot}`);
  console.log(`Inventory: ${counts.blog} blog, ${counts.page} pages, ${counts.training} trainings, ${sourceEntries.filter((entry) => entry.draft).length} drafts`);
  console.log(`Manifest: ${records.length} records`);
  for (const message of warnings) console.warn(`WARN: ${message}`);
  if (errors.length) {
    console.error(`\nMigration audit failed with ${errors.length} error(s):`);
    errors.forEach((message, index) => console.error(`${index + 1}. ${message}`));
    process.exitCode = 1;
  } else {
    console.log("Migration audit passed.");
  }
}

function main() {
  let options;
  try {
    options = parseArguments(process.argv.slice(2));
  } catch (error) {
    console.error(`Error: ${error.message}\n\n${usage()}`);
    process.exitCode = 2;
    return;
  }
  if (options.help) {
    console.log(usage());
    return;
  }
  const workspace = resolve(import.meta.dirname, "..");
  const sourceRoot = options.source;
  if (!existsSync(sourceRoot) || !statSync(sourceRoot).isDirectory()) {
    console.error(`Error: Hugo source directory does not exist: ${sourceRoot}`);
    process.exitCode = 2;
    return;
  }
  if (!existsSync(join(sourceRoot, "content"))) fail(`not a Hugo content source (missing content/): ${sourceRoot}`);

  const sourceEntries = sourceInventory(sourceRoot);
  const { records } = loadManifest(workspace);
  validateInventory(sourceEntries, records, sourceRoot);
  const entryFiles = validateGeneratedContent(workspace, records);
  const { canonicalOwners, staticRoutes } = validateRoutes(workspace, records);
  validateRedirects(workspace, records, canonicalOwners, staticRoutes);
  validateCuratedIndexes(sourceEntries, entryFiles);
  validateMetadataInputs(workspace);
  printReport(sourceRoot, sourceEntries, records);
}

main();
